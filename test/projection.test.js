/**
 * 投影迁移测试：DSH 0.3 的 register 返回「可 await 的 handle」，0.2 只返回 disposer。
 * 两种返回值下 rearmFromLog 都必须把已武装的会话回放出来，0.3 下不得再走已弃用的
 * service.stateOf。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { apply } from '../index.js';

const stop = () => () => {};

/** register 的 0.3 形态：返回一个可调用、也可 await 的释放器。 */
function callableThenable(handle) {
  const release = () => {};
  release.then = (resolve, reject) => Promise.resolve(handle).then(resolve, reject);
  return release;
}

/** 最小 agent：技能注册需要 agent.ctx.get('skills') 与 agent.ctx.effect。 */
const agent = (id) => ({
  id,
  session: { id },
  ctx: {
    get: (key) => (key === 'skills' ? { register: stop } : undefined),
    effect: (callback) => {
      const dispose = callback();
      return typeof dispose === 'function' ? dispose : stop();
    }
  }
});

function makeContext({ register, agents, legacyMode }) {
  const captured = { section: null, legacyReads: 0, warnings: [] };
  const ctx = {
    logger: {
      warn: (message, ...args) => captured.warnings.push({ message, args }),
      error: () => {}
    },
    skills: { register: stop },
    sessionProjections: {
      register: (definition) => register(definition, captured),
      stateOf: () => {
        captured.legacyReads += 1;
        return { pendingCommandId: null, mode: legacyMode };
      }
    },
    systemPrompt: {
      section: (definition) => {
        captured.section = definition;
        return stop;
      }
    },
    agents: { list: () => agents },
    commands: { register: () => stop() },
    tools: { register: () => stop() },
    userQuestions: { ask: async () => ({ answers: [] }) },
    on: () => stop(),
    effect: (callback) => {
      const dispose = callback();
      return typeof dispose === 'function' ? dispose : stop();
    },
    inject: () => stop()
  };
  return { ctx, captured };
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

test('0.3 registration: rearm reads through the awaited handle and arms the section', async () => {
  const handle = { stateOf: () => ({ pendingCommandId: null, mode: 'grill-with-docs' }) };
  const { ctx, captured } = makeContext({
    agents: [agent('s1')],
    legacyMode: 'grill-me',
    register: () => callableThenable(handle)
  });
  const dispose = apply(ctx, undefined);
  try {
    await tick();
    assert.equal(captured.legacyReads, 0, 'the deprecated service.stateOf must not be used');
    const text = captured.section.text({ agent: { id: 's1' } });
    assert.match(text, /grill-with-docs/, 'the handle state, not the legacy state, is replayed');
    assert.equal(captured.warnings.length, 0, 'no warning is expected');
  } finally {
    dispose();
  }
});

test('0.2 registration: a plain disposer falls back to service.stateOf', async () => {
  const { ctx, captured } = makeContext({
    agents: [agent('s1')],
    legacyMode: 'grill-me',
    register: () => stop()
  });
  const dispose = apply(ctx, undefined);
  try {
    await tick();
    assert.equal(captured.legacyReads, 1, 'the 0.2 fallback reads the service');
    assert.match(captured.section.text({ agent: { id: 's1' } }), /Grill Q&A interview mode/);
    assert.match(captured.section.text({ agent: { id: 's1' } }), /grill-me/);
  } finally {
    dispose();
  }
});
