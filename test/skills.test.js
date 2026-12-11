/**
 * 内置技能的正文契约。
 *
 * 锁住两件事：
 * - 文档规则是**指针**，不是复制：官方把 grill-with-docs 定义为「grilling +
 *   domain-modeling」的组合，复制一份压缩版会丢掉多上下文结构，并随官方技能
 *   更新而腐烂；
 * - 无文档模式（grill-me / grilling）不得混入任何写文件的指令。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { GRILLING_SKILL, GRILL_ME_SKILL, GRILL_WITH_DOCS_SKILL } from '../skills.js';

test('docs mode points at the official domain-modeling skill instead of copying it', () => {
  assert.match(GRILL_WITH_DOCS_SKILL, /load the `domain-modeling` skill/i);
  assert.match(GRILL_WITH_DOCS_SKILL, /GLOSSARY-MAP\.md/);
  assert.match(GRILL_WITH_DOCS_SKILL, /ADR-FORMAT\.md/);
});

test('docs mode keeps the ADR rule of thumb as a fallback', () => {
  assert.match(GRILL_WITH_DOCS_SKILL, /hard to reverse/);
  assert.match(GRILL_WITH_DOCS_SKILL, /surprising without context/);
  assert.match(GRILL_WITH_DOCS_SKILL, /real trade-off/);
});

test('interview-only modes carry no file-writing instructions', () => {
  for (const body of [GRILLING_SKILL, GRILL_ME_SKILL]) {
    assert.doesNotMatch(body, /domain-modeling/);
    assert.doesNotMatch(body, /GLOSSARY/);
    assert.doesNotMatch(body, /docs\/adr/);
  }
});

test('both interview modes keep the card instructions', () => {
  for (const body of [GRILL_ME_SKILL, GRILL_WITH_DOCS_SKILL]) {
    assert.match(body, /grill_round/);
    assert.match(body, /JSON-safe/);
  }
});
