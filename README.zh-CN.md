<h1 align="center">dsh-grill-deck</h1>

<p align="center"><a href="https://github.com/ZYL-star-source/dsh-grill-deck/blob/main/README.md">English</a> · <strong>简体中文</strong></p>

<p align="center">
  <a href="https://www.npmjs.com/package/dsh-grill-deck"><img alt="npm 版本" src="https://img.shields.io/npm/v/dsh-grill-deck?label=npm" /></a>
  <a href="https://www.npmjs.com/package/dsh-grill-deck"><img alt="npm 下载量" src="https://img.shields.io/npm/dt/dsh-grill-deck?label=downloads%20total" /></a>
  <a href="https://github.com/ZYL-star-source/dsh-grill-deck/releases/latest"><img alt="GitHub 发布" src="https://img.shields.io/github/v/release/ZYL-star-source/dsh-grill-deck" /></a>
  <a href="https://github.com/ZYL-star-source/dsh-grill-deck"><img alt="GitHub 星标" src="https://img.shields.io/github/stars/ZYL-star-source/dsh-grill-deck" /></a>
  <a href="https://github.com/ZYL-star-source/dsh-grill-deck/blob/main/LICENSE"><img alt="许可证：MIT" src="https://img.shields.io/badge/License-MIT-yellow.svg" /></a>
</p>

<p align="center"><strong>给 DeepSeek Harness 的追问访谈模式。</strong></p>
<p align="center">输入框里点一下，每轮问题以弹卡呈现，点选项就能答。</p>

## 为什么需要它

只被一句「我觉得没问题」过一遍的方案，不叫被评审过的方案。追问是有效的——一次只问当前能定的问题，给真实选项和真实权衡——但逐字打出来太慢，慢到人就不做了。

- **一个开关，按会话生效。** `dsh-grill-deck` 下拉就在输入框右侧，只影响当前这段对话，别的会话不受影响。
- **点着答题。** 模型每轮调用 `grill_round` 把当前「前沿问题」一次性抛给你：每题 2–5 个选项、推荐项排第一、可附一段自由文本，不用打字。
- **是决策树，不是问卷。** 模式指令要求模型只问现在能定的，答完一轮才推进下一轮，而不是一次糊你二十个问题。
- **重启不丢。** 模式存在由会话日志折叠出的投影里，重启或恢复会话后 UI 和模型对「是否已武装」的判断一致。

## 安装

```sh
dsh plugin --profile web add dsh-grill-deck
```

装完重启 DeepSeek Harness。

## 用法

| 命令 | 效果 |
|---|---|
| `/dsh-grill-deck grill-me` | 开启追问模式 |
| `/dsh-grill-deck grill-with-docs` | 追问，并顺手维护 `GLOSSARY.md` / ADR |
| `/dsh-grill-deck off` | 关闭 |
| `/dsh-grill-deck` | 查询当前模式（不改变状态） |

模式按会话生效：A 会话开着追问，B 会话不受影响。

## 它怎么工作

模式指令不是一个开关位，而是每次组装请求时实时决定的一段系统提示词：

- 宿主侧维护每会话的 `armed` 表；`systemPrompt.section('dsh-grill-deck:mode')` 的 `text` 是一个函数，未武装时返回空串，所以不开模式时**零 token**。
- `/dsh-grill-deck` 会写两条仅日志事件：`command/run` 与 `command/done`。
- 会话投影单元 `grillMode` 折叠这两个事件，把 `{ mode }` 推给客户端；下拉框的状态完全来自它，不做额外查询。
- 重启时插件从投影回放武装状态，因此 UI 显示和模型行为不会各说各话。

## 已知边界

- `MODE_SWITCH_TEXTS` 的三句返回文案是**持久化契约**：`command/done.text` 会被回放解析。改文案必须同步升 `stateVersion`，并且不要本地化。
- fork 出来的会话会继承父会话的模式。
- 指令是软约束：它改变模型被告知的工作方式，不限制任何工具。

## 开发

```sh
node --test --experimental-test-isolation=none
```

折叠逻辑（`foldGrillMode` / `parseModeText`）是导出的纯函数，`test/fold.test.js` 覆盖了配对、乱序结算、未知文案、崩溃残留的 pending，以及整段日志回放。

## 许可证

[MIT](./LICENSE)
