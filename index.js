/**
 * dsh-grill-deck — Grill 问答模式插件（Host 半边）
 *
 * - 内置三个 grilling 相关技能正文。由于 web 部署把 skill-filesystem 移到了
 *   preset 作用域层（跨层合并时更近的层整体胜出，与 rank 无关），内置技能
 *   必须注册到每个 agent 自己的作用域层（agent/created），才能稳定压过用户
 *   本地同名技能文件；禁用插件即回退到用户文件。
 * - 注册 grill_round 工具：通过 ctx.userQuestions 弹卡提问，用户点选 + 补充说明。
 * - 注册 /dsh-grill-deck 命令：切换当前会话的访谈模式。模式指令通过一个全局
 *   system-prompt section 注入，其 text 为函数，在每次组装时按
 *   context.agent 判断当前会话是否已武装（未武装返回空串，零提示开销）——
 *   与 dsh-plan-mode 的 plan:policy section 同一范式。
 * - 部署配置 optionsLanguage（auto / zh / en）只决定客户端下拉选项的语言。浏览器
 * - 部署配置 optionsLanguage（auto / zh / en）决定客户端下拉选项的语言，分两层：
 *   cordis config 是部署默认值，`$DSH_HOME/dsh-grill-deck/config.json` 是用户在
 *   「设置 → Grill 问答卡」里存下的偏好；后者压过前者。
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import {
  GRILLING_SKILL,
  GRILL_ME_SKILL,
  GRILL_WITH_DOCS_SKILL
} from './skills.js';
import { z } from 'zod';

const name = 'dsh-grill-deck';
const inject = ['tools', 'userQuestions', 'skills', 'commands', 'agents', 'systemPrompt', 'sessionProjections'];

const MODE_SECTION = 'dsh-grill-deck:mode';
// 位于 TEAM_POLICY(600) 与 PTC_ONLY(800) 之间：行为性指令在工具指南之前生效
const MODE_ORDER = 700;

/**
 * 下拉选项语言的可取值。
 * auto = 跟随界面语言（浏览器 document.documentElement.lang），zh / en 强制覆盖。
 */
const OPTIONS_LANGUAGES = ['auto', 'zh', 'en'];

/**
 * 用户偏好的落盘位置：`$DSH_HOME/dsh-grill-deck/config.json`。
 * 与 dsh-home-paths 同一套约定（$DSH_HOME 优先，否则 ~/.dsh）；本插件不依赖那个包，
 * 因为它是链接进 profile 的第三方插件，裸包名不一定解析得到。
 */
const PREFERENCE_DIR_NAME = 'dsh-grill-deck';
const PREFERENCE_FILE_NAME = 'config.json';
const PREFERENCE_ROUTE = '/dsh-grill-deck/preferences';

/**
 * 部署配置项（cordis.patch.yml 的 config）：客户端下拉选项的**默认**语言。
 *
 * 外层 default 是必需的：Cordis 用 standard-schema 校验「用户原文」，未配置时原文就是
 * undefined，而 zod 的 object 不接受 undefined —— 没有外层 default 会让插件在没写
 * config 的部署里直接校验失败、整块功能不加载。
 */
export const Config = z.object({
  optionsLanguage: z.enum(OPTIONS_LANGUAGES).default('auto')
}).default({ optionsLanguage: 'auto' });


const SKILL_BODIES = {
  grilling: GRILLING_SKILL,
  'grill-me': GRILL_ME_SKILL,
  'grill-with-docs': GRILL_WITH_DOCS_SKILL
};

const SKILL_DESCRIPTIONS = {
  grilling: 'Grill the user relentlessly about a plan, decision, or idea. Use when the user wants to stress-test their thinking, or uses any grill trigger phrases.',
  'grill-me': 'A relentless interview to sharpen a plan or design.',
  'grill-with-docs': 'A relentless interview to sharpen a plan or design, which also creates docs (ADRs and glossary) as we go.'
};

const GRILL_ROUND_DESCRIPTION = [
  'Present the current round of a grilling interview as an interactive answer form the user completes by clicking.',
  'Call once per round with every frontier question. Each question item needs a stable id, a one-line question summary,',
  'and 2-5 options; put the recommended answer first and append "(Recommended)" to its label. Carry the complete question',
  'body (background, tradeoffs, what each option means) in the detail field as Markdown. Set multi_select only when',
  'several options can apply at once. Wait for the result (the chosen labels plus any free-text notes the user typed)',
  'before asking the next round.',
  'The arguments are sent as JSON: quote with 「」 and never put an ASCII double quote inside a string value,',
  'because one unescaped quote makes the whole call invalid and the round is lost before any card is shown.',
  'Keep each detail under 300 characters, and ask at most four questions per round — split a bigger frontier',
  'into consecutive rounds.'
].join(' ');

function skillRegistrations() {
  return Object.keys(SKILL_BODIES).map((skillName) => ({
    name: skillName,
    description: SKILL_DESCRIPTIONS[skillName],
    source: 'runtime',
    ...(skillName === 'grilling'
      ? { whenToUse: 'When the user wants to stress-test a plan, decision, or idea, or uses any grill trigger phrases.' }
      : { invocation: { modelInvocable: false, userInvocable: true } }),
    content: SKILL_BODIES[skillName]
  }));
}

/**
 * DSH 用户数据根目录：$DSH_HOME 优先，否则 ~/.dsh（与 dsh-home-paths 同约定）。
 * @param env - 环境变量表，测试可注入。
 * @returns 绝对路径。
 */
export function dshHomeDir(env = process.env) {
  const configured = typeof env.DSH_HOME === 'string' ? env.DSH_HOME.trim() : '';
  return configured === '' ? join(homedir(), '.dsh') : configured;
}

/** 用户偏好的文件路径（导出供测试与文档使用）。 */
export function preferenceFilePath(env = process.env) {
  return join(dshHomeDir(env), PREFERENCE_DIR_NAME, PREFERENCE_FILE_NAME);
}

/**
 * 校验一份偏好文档：只认已知取值，其余一律 undefined。
 * 绝不把坏值兜底成 auto —— 那会让"写坏了"看起来像"就是这样"。
 * @param raw - 已解析的 JSON 值。
 * @returns 规范化后的偏好，或 undefined（不可用）。
 */
export function normalizePreference(raw) {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const value = raw.optionsLanguage;
  return OPTIONS_LANGUAGES.includes(value) ? { optionsLanguage: value } : undefined;
}

/**
 * 读用户偏好。文件缺失、读不动、或内容不合法都返回 undefined，调用方回落到部署默认值。
 * @param file - 偏好文件路径。
 * @param warn - 诊断输出（仅用于"文件存在但坏了"，缺失是正常状态）。
 */
async function readPreference(file, warn) {
  let text;
  try {
    text = await readFile(file, 'utf8');
  } catch (error) {
    if (error !== null && typeof error === 'object' && error.code === 'ENOENT') return undefined;
    warn(`dsh-grill-deck: cannot read ${file}; falling back to the deployment default: %o`, error);
    return undefined;
  }
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    warn(`dsh-grill-deck: ${file} is not valid JSON; falling back to the deployment default`);
    return undefined;
  }
  const preference = normalizePreference(parsed);
  if (preference === undefined) {
    warn(`dsh-grill-deck: ${file} has no valid optionsLanguage; falling back to the deployment default`);
  }
  return preference;
}

/**
 * 写用户偏好。先建目录再整文件覆盖：这个文件只有一个键，没有需要保留的内容。
 * @param file - 偏好文件路径。
 * @param preference - 已校验的偏好。
 */
async function writePreference(file, preference) {
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(preference, null, 2)}\n`, 'utf8');
}

/** 回复一个 JSON 响应（小载荷，直接拼 Content-Length）。 */
function sendJson(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(payload),
    'cache-control': 'no-store'
  });
  res.end(payload);
}

/** 读请求体并解析 JSON；超过上限或解析失败返回 undefined。 */
async function readJsonBody(req, limitBytes = 4096) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limitBytes) return undefined;
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return undefined;
  }
}

/**
 * 这条路由对所有本地网页都可达：浏览器里任何一个站点都能向 127.0.0.1:端口 发请求。
 * webServer 自己不提供鉴权（见 dsh-host-webserver 的 Known Limitations：
 * 「No server-wide authentication or origin policy — route owners enforce their own」），
 * 所以来源判断是路由自己的责任。
 *
 * 判据只认「同源」：
 * - `Sec-Fetch-Site: cross-site` 直接拒——浏览器会带上它，这条同时覆盖没有 Origin 的简单请求；
 * - 带 `Origin` 的，host 必须等于请求的 `Host`，或等于本服务器对外公布的 origin
 *   （反向代理改写 Host 时靠后者兜底）；
 * - 不带 `Origin` 的（curl、测试、同源 GET）放行：非浏览器调用本来就不受同源策略约束，
 *   挡住它们只会挡住用户自己。
 *
 * `Origin: null`（沙箱 iframe、file:// 页面）或解析不出 host 的一律拒绝。
 *
 * 覆盖不到的一类：DNS rebinding。攻击者让自己的域名解析到 127.0.0.1，此时 Host 与
 * Origin 都是那个域名、彼此一致，按同源判据看不出来。新版本的 DSH 由
 * connection.requestRejection 的 Host 栅栏覆盖（Host 必须是回环/绑定 IP/受信 hosts，
 * 并要求已签名的浏览器会话凭据）；这里只作为没有该服务时的回退。
 */
function isCrossSiteRequest(req, ownOriginHost) {
  const headers = (req && req.headers) || {};
  const fetchSite = headers['sec-fetch-site'];
  if (typeof fetchSite === 'string' && fetchSite.trim().toLowerCase() === 'cross-site') return true;

  const origin = headers.origin;
  if (typeof origin !== 'string' || origin.trim() === '') return false;

  let originHost;
  try {
    originHost = new URL(origin.trim()).host.toLowerCase();
  } catch {
    return true;
  }
  if (originHost === '') return true;

  const host = headers.host;
  if (typeof host === 'string' && host.trim().toLowerCase() === originHost) return false;
  return originHost !== ownOriginHost;
}

/** 本服务器的 origin host；尚未绑定端口时 getOrigin() 会抛，取不到就只按 Host 比对。 */
function ownOriginHost(webCtx) {
  try {
    const server = webCtx.webServer;
    if (typeof server.getOrigin !== 'function') return '';
    return new URL(server.getOrigin()).host.toLowerCase();
  } catch {
    return '';
  }
}

/**
 * 写偏好只接受 JSON。
 * 跨站的 `text/plain` PUT 是「简单请求」，浏览器不发预检就放行了；要求 JSON 之后
 * 它必须先过预检，而没有 CORS 放行头的本站会直接拒掉预检。
 */
function hasJsonContentType(req) {
  const value = ((req && req.headers) || {})['content-type'];
  return typeof value === 'string' && /^application\/json\b/i.test(value.trim());
}

/**
 * 补齐并去重问题 id。
 *
 * id 只是回传答案时的关联键，插件自己按位生成就够，没必要让整轮弹卡失败——
 * 真实会话里出现过模型把 6 道题的 id 全写丢、工具抛错、只能重发一轮的情况。
 * 缺 id / 空白 id / 重复 id 一律就地修好，问题顺序保持不变；卡片上看到的
 * id 与回传的 id 始终是同一份，所以按 id 对答案不会错位。
 *
 * 反过来，缺 question 文案是硬错误：卡片上没有题干，用户无从点选。
 */
function normalizeQuestions(questions) {
  const seen = new Set();
  return questions.map((question, index) => {
    if (question === null || typeof question !== 'object' || Array.isArray(question)) {
      throw new Error(`question #${index + 1} must be an object`);
    }
    if (typeof question.question !== 'string' || question.question.trim() === '') {
      throw new Error(`question #${index + 1} needs a non-empty "question" summary`);
    }
    const raw = typeof question.id === 'string' ? question.id.trim() : '';
    const base = raw === '' ? `q${index + 1}` : raw;
    let id = base;
    let suffix = 2;
    while (seen.has(id)) {
      id = `${base}#${suffix}`;
      suffix += 1;
    }
    seen.add(id);
    return { ...question, id };
  });
}

/** 卡片能渲染的选项：对象且 label 非空；其余一律丢弃而不是让渲染抛错。 */
function isRenderableOption(option) {
  return option !== null
    && typeof option === 'object'
    && !Array.isArray(option)
    && typeof option.label === 'string'
    && option.label.trim() !== '';
}

function questionItems(questions) {
  return questions.map((question) => {
    const options = Array.isArray(question.options)
      ? question.options.filter(isRenderableOption)
      : [];
    return {
      id: question.id,
      question: question.question,
      ...(typeof question.detail === 'string' && question.detail !== '' ? { detail: question.detail } : {}),
      ...(typeof question.header === 'string' && question.header !== '' ? { header: question.header } : {}),
      ...(options.length > 0
        ? {
          options: options.map((option) => ({
            label: option.label,
            ...(typeof option.description === 'string' ? { description: option.description } : {})
          }))
        }
        : {}),
      ...(question.multi_select === true ? { multiSelect: true } : {})
    };
  });
}

// 这三句是投影的持久化契约：command/done.text 会被 parseModeText 回放成机器状态。
// 改文案 = 改投影语义，必须同步升 stateVersion 并接受旧会话失忆；不要 i18n。
const MODE_SWITCH_TEXTS = {
  'grill-me': '已开启 Grill 问答模式：追问。',
  'grill-with-docs': '已开启 Grill 问答模式：追问并生成文档。',
  off: '已关闭 Grill 问答模式。'
};

/**
 * 关闭模式后注入的反向指令。
 *
 * 系统提示词是 in-history 的：关掉模式只是让**新请求**不再追加访谈指令，已经写进
 * 历史的那段「每轮用 grill_round 出卡」不会自己消失，模型会接着照做。所以关闭后
 * 要显式说一句「停」，否则「关掉」只对宿主状态生效，对模型行为无效。
 */
const MODE_OFF_TEXT = [
  'The user switched this session out of the Grill Q&A interview mode (dsh-grill-deck).',
  'Stop the interview now: do not call grill_round, do not ask numbered rounds, and do not wait for card answers.',
  'Answer normally again; decisions already settled in the conversation still hold.'
].join(' ');

/**
 * 从命令结果文本恢复机器状态（与 MODE_SWITCH_TEXTS 保持同源）。
 * 只认这三句：解析失败会静默保持原状态，所以这里的字符串不要本地化、不要改写。
 */
export function parseModeText(text) {
  if (typeof text !== 'string') return undefined;
  if (text.includes('追问并生成文档')) return 'grill-with-docs';
  if (text.includes('已开启')) return 'grill-me';
  if (text.includes('已关闭')) return 'none';
  return undefined;
}

/** 折叠初值（导出供测试直接使用）。 */
export function initialGrillMode() {
  return { pendingCommandId: null, mode: 'none' };
}

/**
 * 投影折叠：只认本插件的命令，且只认与本次 run 配对的 done。
 *
 * 按 commandId 配对，而不是「任意 done 结算」：两个命令可能重叠（双标签页、
 * 或点按钮后立刻在输入框键入）。用布尔 pending 时先到的 done 会清掉标记，
 * 后到的被忽略，投影与内存表就此错位：UI 显示开，模型其实没武装。
 * 导出为纯函数，供 node:test 直接驱动（见 test/fold.test.js）。
 */
export function foldGrillMode(state, event) {
  if (event.type === 'command/run' && event.data.name === 'dsh-grill-deck') {
    return state.pendingCommandId === event.data.commandId
      ? state
      : { pendingCommandId: event.data.commandId, mode: state.mode };
  }
  if (event.type === 'command/done'
    && state.pendingCommandId !== null
    && event.data.commandId === state.pendingCommandId) {
    const mode = parseModeText(event.data.text);
    return { pendingCommandId: null, mode: mode === undefined ? state.mode : mode };
  }
  return state;
}

/**
 * 会话投影：从命令事件推导当前武装模式，供客户端零查询订阅显示。
 * 视图只携带会话状态；选项语言走设置页那条通道（见 preferenceFilePath），不混进这里。
 */
const grillModeProjectionDefinition = {
  key: 'grillMode',
  // 2：pending 布尔 → pendingCommandId（按命令配对），旧 checkpoint 失效后从日志重折，模式不丢
  stateVersion: 2,
  stateSchema: z.object({
    pendingCommandId: z.string().nullable(),
    mode: z.enum(['none', 'grill-me', 'grill-with-docs'])
  }).strict(),
  init: initialGrillMode,
  apply: foldGrillMode,
  wire: {
    viewSchema: z.object({
      mode: z.enum(['none', 'grill-me', 'grill-with-docs'])
    }).strict(),
    view: (state) => ({ mode: state.mode })
  }
};

function apply(ctx, config) {
  const disposers = [];
  const armed = new Map(); // sessionId -> mode
  // 明确关掉过模式的会话：用来在关闭后注入反向指令，而不是让历史里那条旧指令继续生效。
  // 只在本次进程内有效；重启后这里为空，但历史里已经留下了上次的「停」指令。
  const disarmed = new Set();
  const agentSkills = new Map(); // sessionId -> dispose
  // 会话投影：先于 agent 回放注册，客户端订阅当前武装模式（随会话日志回放）。
  // DSH 0.3 起 register 返回「可 await 的 handle，同时自身仍是释放器」；0.2 只返回
  // disposer。读状态优先用 handle.stateOf（0.3 的新 API），拿不到时退回服务上的
  // stateOf（0.2 的 API，0.3 仍保留但标记弃用）。
  let projectionHandle;
  const projectionReady = (async () => {
    try {
      const registered = ctx.sessionProjections.register(grillModeProjectionDefinition);
      if (typeof registered === 'function') disposers.push(registered);
      const handle = await registered;
      if (handle !== null && typeof handle === 'object' && typeof handle.stateOf === 'function') {
        projectionHandle = handle;
      }
    } catch (error) {
      ctx.logger.warn('dsh-grill-deck: failed to register the grillMode projection: %o', error);
    }
  })();
  // 部署默认值；用户在设置页存下的偏好压过它
  const deploymentLanguage = config === undefined || config.optionsLanguage === undefined
    ? 'auto'
    : config.optionsLanguage;

  function modeSectionText(skillName) {
    return [
      `The user switched this session into the 「${skillName}」 Grill Q&A interview mode (dsh-grill-deck). Obey the interview instructions below while the mode stays on; present every round through the grill_round answer card.`,
      SKILL_BODIES[skillName]
    ].join('\n\n');
  }

  // 按 agent 注册内置技能：注册到 agent 自己的作用域层（合并链最近层，压过 preset 层的用户文件）
  let warnedSkillsUnavailable = false;
  function registerSkillsForAgent(agent) {
    const agentCtx = agent && agent.ctx;
    const skills = agentCtx && typeof agentCtx.get === 'function' ? agentCtx.get('skills') : undefined;
    if (agent === undefined || agentCtx === undefined || skills === undefined
      || typeof agentCtx.effect !== 'function' || typeof skills.register !== 'function') {
      if (!warnedSkillsUnavailable && agent !== undefined) {
        warnedSkillsUnavailable = true;
        ctx.logger.warn('dsh-grill-deck: agent scope has no usable skills service; built-in grill skills were not registered for it');
      }
      return;
    }
    const id = agent.id;
    if (agentSkills.has(id)) return;
    const dispose = agentCtx.effect(() => {
      const stops = skillRegistrations().map((skill) => skills.register(skill));
      return () => {
        for (const stop of stops) {
          try { stop(); } catch {}
        }
      };
    }, 'dsh-grill-deck: agent skills');
    agentSkills.set(id, dispose);
  }

  // 从会话日志回放武装状态：使行为态（内存表）与显示态（投影）在重启后保持一致
  async function rearmFromLog(agent) {
    const session = agent && agent.session;
    if (session === undefined || armed.has(agent.id)) return;
    let state;
    try {
      await projectionReady;
      state = projectionHandle !== undefined
        ? projectionHandle.stateOf(session)
        : ctx.sessionProjections.stateOf(session, 'grillMode');
    } catch (error) {
      ctx.logger.warn('dsh-grill-deck: failed to replay the armed mode from the session log: %o', error);
      return;
    }
    if (state !== undefined && state.mode !== 'none') {
      armed.set(agent.id, state.mode);
      disarmed.delete(agent.id);
    }
  }

  // 1) 全局层也注册一份（作为无作用域查询的兜底；会话查询由 agent 层版本胜出）
  for (const skill of skillRegistrations()) {
    disposers.push(ctx.skills.register(skill));
  }

  // 1.6) 选项语言偏好：浏览器半边的设置页（settings.section）通过这条路由读写。
  // webServer 只在 Web 部署里存在（headless/TUI 没有），所以用 ctx.inject 做可选依赖，
  // 而不是写进 inject 让整个插件等一个可能永远不出现的服务。
  //
  // 浏览器信任栅栏：DSH 的 /api 只保护它自己的 prefix 路由，插件在裸 webServer 上注册的
  // exact 路由排在它前面，所以这里必须自己接 connection.requestRejection —— 它先做
  // Host/Origin 栅栏（Host 必须回环/绑定 IP/受信 hosts，sec-fetch-site: cross-site 直接
  // 拒），再校验已签名的浏览器会话 cookie 或 API 凭据；两者都过才进入 handler。
  // 旧版 DSH 没有该服务时退回本插件自己的跨站检查（见 isCrossSiteRequest）。
  ctx.inject(['webServer'], (webCtx) => {
    const rejectionOf = (req) => {
      const connection = webCtx.get('connection');
      if (connection !== undefined && typeof connection.requestRejection === 'function') {
        return connection.requestRejection(req);
      }
      return isCrossSiteRequest(req, ownOriginHost(webCtx)) ? 403 : undefined;
    };
    const handler = async (req, res) => {
      const rejected = rejectionOf(req);
      if (rejected !== undefined) {
        sendJson(res, rejected, { error: rejected === 401 ? 'unauthorized' : 'forbidden' });
        return;
      }
      const method = String(req.method || 'GET').toUpperCase();
      const file = preferenceFilePath();
      if (method === 'GET') {
        const preference = await readPreference(file, (message, ...args) => webCtx.logger.warn(message, ...args));
        sendJson(res, 200, {
          optionsLanguage: preference === undefined ? deploymentLanguage : preference.optionsLanguage
        });
        return;
      }
      if (method !== 'PUT') {
        sendJson(res, 405, { error: 'method not allowed' });
        return;
      }
      if (!hasJsonContentType(req)) {
        sendJson(res, 415, { error: 'content-type must be application/json' });
        return;
      }
      const preference = normalizePreference(await readJsonBody(req));
      if (preference === undefined) {
        sendJson(res, 400, { error: `optionsLanguage must be one of ${OPTIONS_LANGUAGES.join(', ')}` });
        return;
      }
      try {
        await writePreference(file, preference);
      } catch (error) {
        webCtx.logger.warn('dsh-grill-deck: cannot write %s: %o', file, error);
        sendJson(res, 500, { error: 'failed to write the preference' });
        return;
      }
      sendJson(res, 200, preference);
    };
    webCtx.effect(() => webCtx.webServer.register({
      kind: 'exact',
      path: PREFERENCE_ROUTE,
      handler
    }), 'dsh-grill-deck: options-language preference route');
  });

  // 2) 已存在的 agent 立即注册并回放武装状态；后续 agent 在 agent/created 里处理
  for (const agent of ctx.agents.list()) {
    registerSkillsForAgent(agent);
    rearmFromLog(agent).catch(() => {});
  }
  disposers.push(ctx.on('agent/created', (payload) => {
    const agent = payload && payload.agent;
    registerSkillsForAgent(agent);
    rearmFromLog(agent).catch(() => {});
  }));
  disposers.push(ctx.on('agent/disposed', (payload) => {
    const id = payload && payload.agent ? payload.agent.id : undefined;
    if (id === undefined) return;
    const skillEntry = agentSkills.get(id);
    if (skillEntry !== undefined) {
      try { skillEntry(); } catch {}
      agentSkills.delete(id);
    }
    armed.delete(id);
    disarmed.delete(id);
  }));

  // 3) 模式指令 section（全局注册，text 按当前组装的会话条件输出）
  disposers.push(ctx.systemPrompt.section({
    name: MODE_SECTION,
    order: MODE_ORDER,
    text: (context) => {
      const id = context && context.agent ? context.agent.id : undefined;
      if (id === undefined) return '';
      const mode = armed.get(id);
      if (mode !== undefined) return modeSectionText(mode);
      return disarmed.has(id) ? MODE_OFF_TEXT : '';
    }
  }));

  // 4) grill_round 工具：阻塞等待用户在弹卡中点选回答（阻塞式，同 ask_user_question）
  disposers.push(ctx.tools.register({
    name: 'grill_round',
    description: GRILL_ROUND_DESCRIPTION,
    parameters: {
      type: 'object',
      required: ['questions'],
      properties: {
        questions: {
          type: 'array',
          description: 'The whole frontier of this round, one item per question.',
          items: {
            type: 'object',
            required: ['id', 'question'],
            properties: {
              id: { type: 'string', description: 'Stable id for this question; echoed in the answer.' },
              question: { type: 'string', description: 'One-line summary of the question shown on the card, prefixed with its question number (e.g. "Q1 - ...") so it matches the numbered text version.' },
              detail: {
                type: 'string',
                description: 'The complete question body in Markdown: background, the tradeoffs, and what each option means. Put the full context here so the user can decide from the card alone.'
              },
              header: { type: 'string', description: 'Optional short heading, such as "Round 2".' },
              options: {
                type: 'array',
                description: '2-5 choices; put the recommended answer first and append "(Recommended)" to its label.',
                items: {
                  type: 'object',
                  required: ['label'],
                  properties: {
                    label: { type: 'string', description: 'Short user-facing option label.' },
                    description: {
                      type: 'string',
                      description: 'The key tradeoff or difference this choice implies; may span a few sentences for complex options. Shown under the option on the card.'
                    }
                  }
                }
              },
              multi_select: { type: 'boolean', description: 'Whether the user may select more than one option. Defaults to false.' }
            }
          }
        }
      }
    },
    output: {
      schema: {
        type: 'object',
        required: ['answers'],
        properties: {
          answers: {
            type: 'array',
            description: 'One item per question: the chosen labels and any free-text notes the user typed.',
            items: {
              type: 'object',
              required: ['id', 'selected'],
              properties: {
                id: { type: 'string', description: 'Stable question id echoed from the request.' },
                selected: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'Selected option labels; empty with no custom means the user skipped this question.'
                },
                custom: { type: 'string', description: 'Optional free-text notes (补充说明) the user typed.' }
              }
            }
          }
        }
      },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }]
    },
    async execute(args, exec) {
      if (!Array.isArray(args.questions) || args.questions.length === 0) {
        throw new Error('grill_round requires at least one question');
      }
      const questions = normalizeQuestions(args.questions);
      if (exec.agent === undefined) {
        throw new Error('grill_round requires a live agent session');
      }
      const result = await ctx.userQuestions.ask({
        questions: questionItems(questions),
        agent: exec.agent,
        signal: exec.signal,
        wait: { callId: exec.callId }
      });
      return {
        answers: result.answers.map((answer) => ({
          id: answer.id,
          selected: [...answer.selected],
          ...(answer.custom !== undefined ? { custom: answer.custom } : {})
        }))
      };
    }
  }));

  // 5) /dsh-grill-deck 命令：武装/解除当前会话的访谈模式（返回人类可读文案）
  disposers.push(ctx.commands.register({
    name: 'dsh-grill-deck',
    description: '查看或切换 Grill 问答模式（追问 / 追问并生成文档 / 关）',
    recordInput: false,
    handler: async (invocation) => {
      const sessionId = invocation.agent && invocation.agent.id;
      const input = String(invocation.rawInput || '').trim();
      if (sessionId === undefined) {
        return { kind: 'error', text: 'dsh-grill-deck: this session has no live agent.' };
      }
      if (input === '') {
        const mode = armed.get(sessionId);
        return {
          kind: 'success',
          text: mode === undefined
            ? 'Grill 问答模式：关'
            : `Grill 问答模式：${mode === 'grill-with-docs' ? '追问并生成文档' : '追问'}`
        };
      }
      if (input === 'off') {
        armed.delete(sessionId);
        disarmed.add(sessionId);
        return { kind: 'success', text: MODE_SWITCH_TEXTS.off };
      }
      const skillName = input.split(/\s+/u)[0];
      if (SKILL_BODIES[skillName] === undefined) {
        return { kind: 'error', text: 'usage: /dsh-grill-deck <grilling|grill-me|grill-with-docs|off>' };
      }
      armed.set(sessionId, skillName);
      disarmed.delete(sessionId);
      const mode = skillName === 'grill-with-docs' ? 'grill-with-docs' : 'grill-me';
      return { kind: 'success', text: MODE_SWITCH_TEXTS[mode] };
    }
  }));

  return () => {
    armed.clear();
    disarmed.clear();
    for (const dispose of agentSkills.values()) {
      try { dispose(); } catch {}
    }
    agentSkills.clear();
    for (const dispose of disposers) {
      try { dispose(); } catch {}
    }
  };
}

export { apply, inject, name };
