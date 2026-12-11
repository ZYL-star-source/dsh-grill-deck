/**
 * 选项语言的两层配置与它的读写通道。
 *
 * 锁住三件事：
 * - Cordis 用 standard-schema 校验「用户原文」，没写 config 时原文就是 undefined；
 *   zod 的 object 不接受 undefined，所以省略 / 空对象都必须落到 auto，否则一个没配
 *   config 的部署会整块插件校验失败。
 * - 偏好文件只认三个取值：坏值不许静默变成 auto，也不许让文件里残留的东西生效。
 * - 偏好路由（设置页唯一的读写通道）：GET 回「用户偏好 > 部署默认值」，PUT 落盘，
 *   非法值 400，其它方法 405。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import {
  Config,
  apply,
  dshHomeDir,
  normalizePreference,
  preferenceFilePath
} from '../index.js';

const validate = (value) => Config['~standard'].validate(value);

test('an omitted config falls back to auto', () => {
  assert.deepEqual(validate(undefined), { value: { optionsLanguage: 'auto' } });
});

test('an empty config object falls back to auto', () => {
  assert.deepEqual(validate({}), { value: { optionsLanguage: 'auto' } });
});

test('zh and en pass through verbatim', () => {
  assert.deepEqual(validate({ optionsLanguage: 'zh' }), { value: { optionsLanguage: 'zh' } });
  assert.deepEqual(validate({ optionsLanguage: 'en' }), { value: { optionsLanguage: 'en' } });
});

test('an unknown language is rejected instead of silently ignored', () => {
  const result = validate({ optionsLanguage: 'fr' });
  assert.ok(result.issues, 'an unknown language must fail config validation');
});

test('the preference document accepts only the three known values', () => {
  assert.deepEqual(normalizePreference({ optionsLanguage: 'zh' }), { optionsLanguage: 'zh' });
  assert.equal(normalizePreference({ optionsLanguage: 'fr' }), undefined);
  assert.equal(normalizePreference({ optionsLanguage: 42 }), undefined);
  assert.equal(normalizePreference({}), undefined);
  assert.equal(normalizePreference(null), undefined);
  assert.equal(normalizePreference([]), undefined);
  assert.equal(normalizePreference('zh'), undefined);
});

test('the preference file lives under $DSH_HOME', () => {
  assert.equal(
    preferenceFilePath({ DSH_HOME: 'C:\\dsh-home' }),
    join('C:\\dsh-home', 'dsh-grill-deck', 'config.json')
  );
  assert.equal(dshHomeDir({ DSH_HOME: '' }).endsWith('.dsh'), true, 'an empty DSH_HOME falls back to ~/.dsh');
  assert.equal(preferenceFilePath({}).includes(join('dsh-grill-deck', 'config.json')), true);
});

/** 最小 cordis 上下文：只提供 apply 真正会碰的服务，并把注册物截下来。 */
function fakeContext() {
  const captured = { warnings: [] };
  const stop = () => () => {};
  const webServer = {
    register: (route) => {
      captured.route = route;
      return stop();
    },
    getOrigin: () => 'http://127.0.0.1:3000'
  };
  const ctx = {
    logger: { warn: (...args) => captured.warnings.push(args), error() {} },
    skills: { register: stop },
    sessionProjections: {
      register: (definition) => {
        captured.projection = definition;
        return stop();
      }
    },
    agents: { list: () => [] },
    systemPrompt: {
      section: (section) => {
        captured.section = section;
        return stop();
      }
    },
    tools: {
      register: (tool) => {
        captured.tool = tool;
        return stop();
      }
    },
    commands: {
      register: (command) => {
        captured.command = command;
        return stop();
      }
    },
    on: () => stop(),
    effect: (callback) => {
      const dispose = callback();
      return typeof dispose === 'function' ? dispose : stop();
    },
    inject: (deps, callback) => {
      captured.injectDeps = deps;
      callback({
        logger: ctx.logger,
        effect: ctx.effect,
        webServer,
        // 旧版没有 connection 服务：路由退回插件自己的跨站检查；用例可注入替换
        get: (name) => (name === 'connection' ? captured.connection : undefined)
      });
      return stop();
    }
  };
  return { captured, ctx };
}

/**
 * 驱动一条路由：造 req/res，返回 status 与解析后的 JSON。
 * 默认带同源 Host；有 body 时带 JSON 类型，`headers` 可逐项覆盖。
 */
async function callRoute(route, method, body, headers = {}) {
  const chunks = body === undefined ? [] : [Buffer.from(JSON.stringify(body), 'utf8')];
  const req = {
    method,
    headers: {
      host: '127.0.0.1:3000',
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...headers
    },
    async *[Symbol.asyncIterator]() {
      for (const chunk of chunks) yield chunk;
    }
  };
  let status = 0;
  let payload = '';
  const res = {
    writeHead(code) {
      status = code;
    },
    end(text) {
      payload = text ?? '';
    }
  };
  await route.handler(req, res);
  return { status, json: payload === '' ? undefined : JSON.parse(payload) };
}

/** 每个用例一个临时 DSH_HOME，跑完恢复并清掉。 */
async function withHome(run) {
  const home = await mkdtemp(join(tmpdir(), 'grill-deck-'));
  const previous = process.env.DSH_HOME;
  process.env.DSH_HOME = home;
  try {
    return await run(home);
  } finally {
    if (previous === undefined) delete process.env.DSH_HOME;
    else process.env.DSH_HOME = previous;
    await rm(home, { recursive: true, force: true });
  }
}

test('apply registers the preference route behind an optional webServer', async () => {
  await withHome(async () => {
    const { captured, ctx } = fakeContext();
    const dispose = apply(ctx, { optionsLanguage: 'zh' });
    assert.deepEqual(captured.injectDeps, ['webServer']);
    assert.equal(captured.route.kind, 'exact');
    assert.equal(captured.route.path, '/dsh-grill-deck/preferences');
    assert.equal(captured.tool.name, 'grill_round');
    assert.equal(captured.command.name, 'dsh-grill-deck');
    dispose();
  });
});

test('the route serves the deployment default until the user saves', async () => {
  await withHome(async () => {
    const { captured, ctx } = fakeContext();
    const dispose = apply(ctx, { optionsLanguage: 'zh' });
    assert.deepEqual(await callRoute(captured.route, 'GET'), { status: 200, json: { optionsLanguage: 'zh' } });
    dispose();
  });
});

test('a saved preference persists and wins over the deployment default', async () => {
  await withHome(async () => {
    const { captured, ctx } = fakeContext();
    const dispose = apply(ctx, { optionsLanguage: 'zh' });
    assert.deepEqual(
      await callRoute(captured.route, 'PUT', { optionsLanguage: 'en' }),
      { status: 200, json: { optionsLanguage: 'en' } }
    );
    assert.deepEqual(JSON.parse(await readFile(preferenceFilePath(), 'utf8')), { optionsLanguage: 'en' });
    assert.deepEqual(await callRoute(captured.route, 'GET'), { status: 200, json: { optionsLanguage: 'en' } });
    dispose();
  });
});

test('an unknown language is refused and overwrites nothing', async () => {
  await withHome(async () => {
    const { captured, ctx } = fakeContext();
    const dispose = apply(ctx, { optionsLanguage: 'auto' });
    await callRoute(captured.route, 'PUT', { optionsLanguage: 'en' });
    const rejected = await callRoute(captured.route, 'PUT', { optionsLanguage: 'fr' });
    assert.equal(rejected.status, 400);
    assert.deepEqual(JSON.parse(await readFile(preferenceFilePath(), 'utf8')), { optionsLanguage: 'en' });
    const malformed = await callRoute(captured.route, 'PUT', 'not an object');
    assert.equal(malformed.status, 400);
    dispose();
  });
});

test('other methods are refused with 405', async () => {
  await withHome(async () => {
    const { captured, ctx } = fakeContext();
    const dispose = apply(ctx, undefined);
    assert.equal((await callRoute(captured.route, 'POST', { optionsLanguage: 'en' })).status, 405);
    dispose();
  });
});

test('a corrupt preference file falls back to the deployment default', async () => {
  await withHome(async () => {
    const file = preferenceFilePath();
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, '{ not json', 'utf8');
    const { captured, ctx } = fakeContext();
    const dispose = apply(ctx, { optionsLanguage: 'en' });
    assert.deepEqual(await callRoute(captured.route, 'GET'), { status: 200, json: { optionsLanguage: 'en' } });
    assert.ok(captured.warnings.length > 0, 'a broken file must be reported, not silently ignored');
    dispose();
  });
});

test('a cross-site caller can neither read nor write the preference', async () => {
  await withHome(async () => {
    const { captured, ctx } = fakeContext();
    const dispose = apply(ctx, { optionsLanguage: 'zh' });
    const crossSite = { origin: 'https://evil.example' };
    assert.equal((await callRoute(captured.route, 'GET', undefined, crossSite)).status, 403);
    assert.equal((await callRoute(captured.route, 'PUT', { optionsLanguage: 'en' }, crossSite)).status, 403);
    assert.deepEqual(
      await callRoute(captured.route, 'GET'),
      { status: 200, json: { optionsLanguage: 'zh' } },
      'the refused write must not have landed'
    );
    dispose();
  });
});

test('Sec-Fetch-Site: cross-site is refused even when Origin is absent', async () => {
  await withHome(async () => {
    const { captured, ctx } = fakeContext();
    const dispose = apply(ctx, { optionsLanguage: 'zh' });
    const got = await callRoute(captured.route, 'GET', undefined, { 'sec-fetch-site': 'cross-site' });
    assert.equal(got.status, 403);
    dispose();
  });
});

test('a null or unparsable origin is refused', async () => {
  await withHome(async () => {
    const { captured, ctx } = fakeContext();
    const dispose = apply(ctx, { optionsLanguage: 'zh' });
    assert.equal((await callRoute(captured.route, 'GET', undefined, { origin: 'null' })).status, 403);
    assert.equal((await callRoute(captured.route, 'GET', undefined, { origin: 'not a url' })).status, 403);
    dispose();
  });
});

test('same-origin, proxied and non-browser callers still pass', async () => {
  await withHome(async () => {
    const { captured, ctx } = fakeContext();
    const dispose = apply(ctx, { optionsLanguage: 'zh' });
    const accepted = [
      {},                                                                    // curl / 测试：不带 Origin
      { origin: 'http://127.0.0.1:3000' },                                   // 同源
      { origin: 'http://127.0.0.1:3000', host: 'proxy.internal:8080' },      // 反代改写 Host，靠 getOrigin 兜底
      { origin: 'http://127.0.0.1:3000', 'sec-fetch-site': 'same-origin' }
    ];
    for (const headers of accepted) {
      const got = await callRoute(captured.route, 'GET', undefined, headers);
      assert.equal(got.status, 200, `rejected ${JSON.stringify(headers)}`);
    }
    dispose();
  });
});

test('the route runs behind the connection trust fence when the Host provides one', async () => {
  await withHome(async () => {
    const { captured, ctx } = fakeContext();
    const dispose = apply(ctx, { optionsLanguage: 'zh' });
    captured.connection = { requestRejection: () => 401 };
    assert.deepEqual(await callRoute(captured.route, 'GET'), { status: 401, json: { error: 'unauthorized' } });
    captured.connection = { requestRejection: () => 403 };
    assert.deepEqual(await callRoute(captured.route, 'GET'), { status: 403, json: { error: 'forbidden' } });
    captured.connection = { requestRejection: () => undefined };
    assert.deepEqual(await callRoute(captured.route, 'GET'), { status: 200, json: { optionsLanguage: 'zh' } });
    dispose();
  });
});

test('a write must carry application/json, so a cross-site simple request cannot land', async () => {
  await withHome(async () => {
    const { captured, ctx } = fakeContext();
    const dispose = apply(ctx, { optionsLanguage: 'zh' });
    const plain = await callRoute(
      captured.route,
      'PUT',
      { optionsLanguage: 'en' },
      { 'content-type': 'text/plain' }
    );
    assert.equal(plain.status, 415);
    assert.deepEqual(await callRoute(captured.route, 'GET'), { status: 200, json: { optionsLanguage: 'zh' } });
    dispose();
  });
});

/**
 * 模式 section 的三种状态。
 *
 * 背景：系统提示词是 in-history 的，关闭模式只能让新请求不再追加访谈指令，已经写进
 * 历史的那段会继续生效——所以关闭后必须显式注入「停」，否则模型接着按访谈办事。
 */
const sectionTextOf = (captured, id) => captured.section.text({ agent: { id } });

test('the mode section is empty for a session that never armed', () => {
  const { captured, ctx } = fakeContext();
  const dispose = apply(ctx, undefined);
  assert.equal(sectionTextOf(captured, 'agent-1'), '');
  assert.equal(captured.section.text({}), '');
  dispose();
});

test('switching the mode off replaces the interview instructions with an explicit stop', async () => {
  const { captured, ctx } = fakeContext();
  const dispose = apply(ctx, undefined);
  const agent = { id: 'agent-1' };

  await captured.command.handler({ agent, rawInput: 'grill-me' });
  assert.match(sectionTextOf(captured, agent.id), /Grill Q&A interview mode/);

  await captured.command.handler({ agent, rawInput: 'off' });
  const text = sectionTextOf(captured, agent.id);
  assert.match(text, /out of the Grill Q&A interview mode/);
  assert.match(text, /do not call grill_round/);
  assert.doesNotMatch(text, /Interview the user relentlessly/, 'the interview instructions must be gone');
  dispose();
});

test('re-arming after off drops the stop instruction again', async () => {
  const { captured, ctx } = fakeContext();
  const dispose = apply(ctx, undefined);
  const agent = { id: 'agent-1' };

  await captured.command.handler({ agent, rawInput: 'off' });
  assert.match(sectionTextOf(captured, agent.id), /do not call grill_round/);

  await captured.command.handler({ agent, rawInput: 'grill-with-docs' });
  const text = sectionTextOf(captured, agent.id);
  assert.match(text, /Grill Q&A interview mode/);
  assert.doesNotMatch(text, /do not call grill_round/);
  dispose();
});

test('the stop instruction is scoped to the session that turned the mode off', async () => {
  const { captured, ctx } = fakeContext();
  const dispose = apply(ctx, undefined);
  await captured.command.handler({ agent: { id: 'a1' }, rawInput: 'grill-me' });
  await captured.command.handler({ agent: { id: 'a1' }, rawInput: 'off' });
  assert.match(sectionTextOf(captured, 'a1'), /do not call grill_round/);
  assert.equal(sectionTextOf(captured, 'a2'), '', 'another session must stay untouched');
  dispose();
});
