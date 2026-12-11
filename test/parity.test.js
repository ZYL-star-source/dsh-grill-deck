/**
 * 三方对比测试：同一份 grill_round 入参，宿主（卡片）与客户端（气泡、工具行）必须解析出
 * 完全相同的数据。
 *
 * 为什么需要它：浏览器侧无法 import 宿主的解析实现（DSH 客户端模块图是扁平的，一个插件
 * 只有一个模块节点），所以 index.js 与 client.js 是刻意的两份实现。两份规则的漂移在
 * 0.1.5 之前是真实存在的——模型漏写 id 时卡片正常、气泡静默消失。这张表就是防漂移的锁：
 * 改任何一边的规则，这里都必须同步，否则测试红。
 *
 * 失败形态允许不同：宿主抛错（工具调用失败），客户端返回 null（不渲染）——两者都不产生
 * 用户可见的问答，效果等价。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { apply } from '../index.js';

/** 在 Node 里加载浏览器半边的 factory：只需要 window 与一个 React 桩。 */
const descriptors = [];
globalThis.window = { __ModuleLoader__: { load: (descriptor) => descriptors.push(descriptor) } };
globalThis.document = {
  querySelector: () => null,
  createElement: () => ({ style: {}, dataset: {} }),
  head: { appendChild() {} }
};

await import('../client.js');

const reactStub = {
  createElement: (...args) => ({ args }),
  useState: (value) => [typeof value === 'function' ? value() : value, () => {}],
  useEffect: () => {},
  useReducer: (_reducer, initial) => [initial, () => {}],
  useRef: () => ({ current: null }),
  useCallback: (fn) => fn
};
const clientModule = descriptors[0].factory((id) => {
  if (id === 'react') return reactStub;
  if (id === 'react-dom') return { createPortal: (node) => node };
  return {};
});
const clientParseQuestions = clientModule.__parseQuestions;
assert.equal(typeof clientParseQuestions, 'function', 'the client must expose its parser for this test');

/** 最小上下文：把卡片实际收到的题面截下来。 */
function fakeContext() {
  const captured = { asked: [] };
  const stop = () => () => {};
  return {
    captured,
    ctx: {
      logger: { warn() {}, error() {} },
      skills: { register: stop },
      sessionProjections: { register: () => stop() },
      systemPrompt: { section: () => stop() },
      agents: { list: () => [] },
      commands: { register: () => stop() },
      tools: {
        register: (tool) => {
          captured.tool = tool;
          return stop();
        }
      },
      userQuestions: {
        ask: async (request) => {
          captured.asked.push(request);
          return { answers: [] };
        }
      },
      on: () => stop(),
      effect: (callback) => {
        const dispose = callback();
        return typeof dispose === 'function' ? dispose : stop();
      },
      inject: () => stop()
    }
  };
}

/** 让宿主跑一次 execute，返回卡片收到的题面；入参非法时抛出。 */
async function hostQuestions(questions) {
  const { captured, ctx } = fakeContext();
  const dispose = apply(ctx, undefined);
  try {
    await captured.tool.execute({ questions }, { agent: { id: 'a1' }, callId: 'c1' });
    return captured.asked[0].questions;
  } finally {
    dispose();
  }
}

/** 客户端那侧：像浏览器一样收到的是参数 JSON 字符串。 */
const clientQuestions = (questions) => clientParseQuestions(JSON.stringify({ questions }));

const CASES = [
  {
    name: 'a plain round',
    input: [
      {
        id: 'q1',
        question: 'Q1 - 文档定位',
        detail: '给谁看',
        header: 'Round 1',
        options: [{ label: '方案为主 (Recommended)', description: '主线清楚' }, { label: '只写操作' }]
      },
      { id: 'q2', question: 'Q2 - 格式', multi_select: true }
    ]
  },
  {
    name: 'missing ids are filled by position',
    input: [{ question: 'Q1 - a' }, { question: 'Q2 - b' }]
  },
  {
    name: 'duplicate ids are made unique',
    input: [{ id: 'q1', question: 'a' }, { id: 'q1', question: 'b' }]
  },
  {
    name: 'blank and padded ids are normalized',
    input: [{ id: '   ', question: 'a' }, { id: '  q2  ', question: 'b' }]
  },
  {
    name: 'a generated id does not collide with a later explicit one',
    input: [{ question: 'a' }, { id: 'q1', question: 'b' }]
  },
  {
    name: 'empty detail and header are dropped',
    input: [{ id: 'q1', question: 'a', detail: '', header: '' }]
  },
  {
    name: 'options that cannot render are dropped',
    input: [{ id: 'q1', question: 'a', options: [{ label: '  ' }, null, 'str', { description: 'x' }, { label: 'ok' }] }]
  },
  {
    name: 'a non-array options value is ignored',
    input: [{ id: 'q1', question: 'a', options: 'nope' }]
  },
  {
    name: 'multi_select false stays absent',
    input: [{ id: 'q1', question: 'a', multi_select: false }]
  }
];

for (const testCase of CASES) {
  test(`host and client parse identically: ${testCase.name}`, async () => {
    const host = await hostQuestions(testCase.input);
    const client = clientQuestions(testCase.input);
    assert.deepEqual(client, host);
  });
}

test('both sides reject a question with no summary, with different failure shapes', async () => {
  await assert.rejects(() => hostQuestions([{ id: 'q1' }]), /needs a non-empty "question" summary/);
  assert.equal(clientQuestions([{ id: 'q1' }]), null);
});

test('both sides reject an empty round', async () => {
  await assert.rejects(() => hostQuestions([]), /at least one question/);
  assert.equal(clientQuestions([]), null);
  assert.equal(clientQuestions(undefined), null);
});

test('both sides reject a non-object item', async () => {
  await assert.rejects(() => hostQuestions(['q1']), /must be an object/);
  assert.equal(clientQuestions(['q1']), null);
});
