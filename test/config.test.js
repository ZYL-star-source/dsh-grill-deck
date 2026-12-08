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
    }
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
      callback({ logger: ctx.logger, effect: ctx.effect, webServer });
      return stop();
    }
  };
  return { captured, ctx };
}

/** 驱动一条路由：造 req/res，返回 status 与解析后的 JSON。 */
async function callRoute(route, method, body) {
  const chunks = body === undefined ? [] : [Buffer.from(JSON.stringify(body), 'utf8')];
  const req = {
    method,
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
