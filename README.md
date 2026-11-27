# dsh-grill-deck

> 给 DeepSeek Harness 加一个「追问访谈」模式：输入框右侧点一下，会话里的人设立刻变成不留情面的访谈者，每轮问题以弹卡呈现，点选项就能答，不用逐字打字。
>
> A Grill Q&A mode for DeepSeek Harness: one switch in the composer turns the session into a relentless interviewer. Every round arrives as an answer card — click an option, add a note if you want, no typing.

---

## 它做什么

- **一键切换模式**：输入框右侧的 `dsh-grill-deck · 关/追问` 下拉，或直接敲斜杠命令。
- **弹卡答题**：模型每轮用 `grill_round` 把当前「前沿问题」一次性抛给你，每题 2–5 个带权衡说明的选项，推荐项排第一，可多选，也可补充自由文本。
- **设计树推进**：模式指令要求模型按「决策树 + 前沿」组织提问，答完一轮才推进下一轮，不会一次糊你二十个问题。
- **重启不丢**：模式状态由会话日志折叠出的投影（`grillMode`）表示，重启或恢复会话后自动回放，UI 和模型行为两边一致。

## 安装

```sh
dsh plugin --profile web add dsh-grill-deck
```

装完重启 DSH。

## 用法

| 命令 | 效果 |
|---|---|
| `/dsh-grill-deck grill-me` | 开启追问模式 |
| `/dsh-grill-deck grill-with-docs` | 追问，并顺手维护 GLOSSARY.md / ADR |
| `/dsh-grill-deck off` | 关闭 |
| `/dsh-grill-deck` | 查询当前状态（不改变模式） |

模式按会话生效：A 会话开着追问，B 会话不受影响。

## 它怎么工作

模式指令不是一个开关位，而是每次组装请求时实时决定的一段系统提示词：

- 宿主侧维护每会话的 `armed` 表；`systemPrompt.section('dsh-grill-deck:mode')` 的 `text` 是一个函数，未武装时返回空串，**不产生任何 token**。
- `/dsh-grill-deck` 命令会写两条仅日志事件 `command/run` 与 `command/done`。
- 会话投影单元 `grillMode` 折叠这两个事件，把 `{ mode }` 推给客户端；下拉框的状态完全来自它，不做额外查询。
- 重启时插件从投影回放武装状态，因此 UI 显示和模型行为不会各说各话。

## 已知边界

- `MODE_SWITCH_TEXTS` 的三句返回文案是**投影的持久化契约**：`command/done.text` 会被回放解析。改文案必须同步升 `stateVersion`，并且不要本地化。
- fork 出来的会话会继承父会话的模式。
- 指令是软约束：它改变模型被告知的工作方式，不限制任何工具。

## 开发

```sh
node --test --experimental-test-isolation=none
```

折叠逻辑（`foldGrillMode` / `parseModeText`）是导出的纯函数，`test/fold.test.js` 表驱动覆盖了配对、乱序、未知文案、崩溃残留和整段日志回放。

## License

[MIT](./LICENSE)
