/**
 * dsh-grill-deck 投影折叠表驱动测试。
 *
 * 覆盖三类曾经只能靠重启复现的故障：
 * - 两个命令重叠时，done 必须按 commandId 配对；
 * - command/run 写了而 done 丢了（进程被杀），不能误结算后面的命令；
 * - 未知/旧文案不能让模式静默变形。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { foldGrillMode, initialGrillMode, parseModeText } from '../index.js';

const ARM = '已开启 Grill 问答模式：追问。';
const ARM_DOCS = '已开启 Grill 问答模式：追问并生成文档。';
const OFF = '已关闭 Grill 问答模式。';

const run = (commandId, name = 'dsh-grill-deck') => ({ type: 'command/run', data: { commandId, name } });
const done = (commandId, text) => ({ type: 'command/done', data: { commandId, kind: 'success', text } });
const fold = (events) => events.reduce(foldGrillMode, initialGrillMode());

test('arming a session records the mode and clears the pending command', () => {
  assert.deepEqual(fold([run('a'), done('a', ARM)]), { pendingCommandId: null, mode: 'grill-me' });
});

test('disarming returns the session to none', () => {
  assert.deepEqual(
    fold([run('a'), done('a', ARM), run('b'), done('b', OFF)]),
    { pendingCommandId: null, mode: 'none' }
  );
});

test('docs mode is preserved verbatim', () => {
  assert.deepEqual(fold([run('a'), done('a', ARM_DOCS)]), { pendingCommandId: null, mode: 'grill-with-docs' });
});

test('overlapping commands settle only their own done', () => {
  // 两个命令交错时，谁的 done 先到都只结算它自己；最后被下达的那个说了算。
  assert.deepEqual(
    fold([run('a'), run('b'), done('a', ARM), done('b', OFF)]),
    { pendingCommandId: null, mode: 'none' }
  );
  // off 的 done 先到：arm 的 done 来晚后被丢弃（它的 pending 已被后一个 run 顶掉），
  // 因此最终状态是 off —— 与"最后下达的是 off"一致。
  assert.deepEqual(
    fold([run('a'), run('b'), done('b', OFF), done('a', ARM)]),
    { pendingCommandId: null, mode: 'none' }
  );
});

test('a done from another command neither settles nor clears the pending run', () => {
  assert.deepEqual(fold([run('a'), done('zzz', ARM)]), { pendingCommandId: 'a', mode: 'none' });
});

test('an unknown result text keeps the current mode', () => {
  assert.deepEqual(
    fold([run('a'), done('a', ARM), run('b'), done('b', '随便说点什么')]),
    { pendingCommandId: null, mode: 'grill-me' }
  );
});

test('unrelated events keep the state reference', () => {
  const state = fold([run('a'), done('a', ARM)]);
  assert.equal(foldGrillMode(state, { type: 'turn/end', data: {} }), state);
  assert.equal(foldGrillMode(state, done('unrelated', ARM)), state);
  const pending = fold([run('a')]);
  assert.equal(foldGrillMode(pending, run('a')), pending, 'the same run replayed must not allocate');
});

test('the pre-rename command name is ignored', () => {
  const state = initialGrillMode();
  assert.equal(foldGrillMode(state, run('a', 'grill-qa')), state);
});

test('replaying a full log reproduces the last committed mode', () => {
  const log = [
    run('a'), done('a', 'armed:grilling'), // 旧版文案：不参与，忽略
    run('b'), done('b', ARM),
    run('c'), done('c', ARM_DOCS),
    run('d'), done('d', OFF),
    run('e'), done('e', ARM)
  ];
  assert.deepEqual(fold(log), { pendingCommandId: null, mode: 'grill-me' });
});

test('a run whose done never arrives leaves the pending command intact', () => {
  // 进程在 run 与 done 之间被杀：pending 停住，但不能让后续无关 done 结算它。
  const crashed = fold([run('a')]);
  assert.deepEqual(crashed, { pendingCommandId: 'a', mode: 'none' });
  assert.equal(foldGrillMode(crashed, done('later', ARM)), crashed);
});

test('parseModeText maps exactly the three committed strings', () => {
  assert.equal(parseModeText(ARM), 'grill-me');
  assert.equal(parseModeText(ARM_DOCS), 'grill-with-docs');
  assert.equal(parseModeText(OFF), 'none');
  assert.equal(parseModeText('Grill 问答模式：关'), undefined);
  assert.equal(parseModeText(undefined), undefined);
  assert.equal(parseModeText(42), undefined);
});
