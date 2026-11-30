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

<p align="center">
  <a href="https://raw.githubusercontent.com/ZYL-star-source/dsh-grill-deck/main/docs/screenshots/answer-card.png"><img src="https://raw.githubusercontent.com/ZYL-star-source/dsh-grill-deck/main/docs/screenshots/answer-card.png" alt="一轮问题以弹卡呈现：题干、两个带权衡说明的选项、推荐标记、补充说明输入框，底部是跳过与提交" width="880" /></a>
</p>

## 背景

这个插件基于 grilling、grill-me、grill-with-docs 这几个技能开发，把同一套追问流程搬到 DSH 原生的选项卡上。用 grilling 的时候，答案得一个字一个字敲出来；换成弹卡之后，点一下选项就行。

- 模型每轮把当前能定的问题一次性抛出来，每题 2–5 个选项，推荐项排第一
- 答案改成点选，需要补充时再写一段；不想补就跳过
- 只问现在能定的，答完一轮才进入下一轮

## 安装

```sh
dsh plugin --profile web add dsh-grill-deck
```

装完重启 DeepSeek Harness。

## 用法

<p align="center">
  <img src="https://raw.githubusercontent.com/ZYL-star-source/dsh-grill-deck/main/docs/screenshots/composer-menu.png" alt="输入框右侧的 dsh-grill-deck 下拉：关、追问、追问并生成文档" width="880" />
</p>

| 命令 | 效果 |
|---|---|
| `/dsh-grill-deck grill-me` | 开启追问模式 |
| `/dsh-grill-deck grill-with-docs` | 追问，并顺手维护 `GLOSSARY.md` / ADR |
| `/dsh-grill-deck off` | 关闭 |
| `/dsh-grill-deck` | 查询当前模式（不改变状态） |

模式按会话生效：A 会话开着追问，B 会话不受影响。

## 配置

<p align="center">
  <img src="https://raw.githubusercontent.com/ZYL-star-source/dsh-grill-deck/main/docs/screenshots/settings-language.png" alt="设置页的 Grill 问答卡：选项语言可选跟随界面语言、中文或 English" width="720" />
</p>

插件界面的语言分两层：

| 层 | 在哪改 | 作用范围 |
|---|---|---|
| 用户偏好 | **设置 → Grill 问答卡**（存到 `$DSH_HOME/dsh-grill-deck/config.json`） | 本机，保存即生效 |
| 部署默认值 | 插件的 `optionsLanguage` Cordis 配置 | 整个部署 / profile |

用户偏好压过部署默认值。打开 设置 → Grill 问答卡，选「跟随界面语言 / 中文 / English」，点保存——输入框那个下拉立刻跟着变，不用刷新页面。

部署默认值写在 DSH 的补丁层文件里——`$DSH_HOME/cordis.patch.yml`（所有 profile 生效）或某个 profile 自己的 `cordis.patch.yml`：

```yaml
- id: dsh-grill-deck
  name: dsh-grill-deck
  config:
    optionsLanguage: en
```

DSH 会热加载这一层补丁；即便如此，设置页里存过的用户偏好仍然优先。

| 取值 | 下拉选项 |
|---|---|
| `auto`（默认） | 跟随界面语言 |
| `zh` | 关 / 追问 / 追问并生成文档 |
| `en` | Off / Interview / Interview + Docs |

这一项覆盖插件自己的全部界面文案：设置页（含标题与说明）、触发器上的模式词与 tooltip、下拉选项、工具调用行。问题卡是 DSH 原生的（跳过 / 提交这些按钮由宿主渲染），命令返回文案和注入会话的模式指令也保持各自的固定措辞。

## 它怎么工作

模式指令不是一个存下来的开关，而是每次组装请求时现算的一段系统提示词；没开模式时这段是空的，不占 token。

开启和关闭都会记进会话日志，界面上的状态由日志推导出来。所以重启或恢复会话之后，界面显示和模型行为仍然一致。

## 已知边界

- fork 出来的会话会继承父会话的模式。
- 指令是软约束：它改变模型被告知的工作方式，不限制任何工具。

## 许可证

[MIT](./LICENSE)
