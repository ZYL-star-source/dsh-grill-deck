<h1 align="center">dsh-grill-deck</h1>

<p align="center"><a href="https://github.com/ZYL-star-source/dsh-grill-deck/blob/main/README.md">English</a> · <strong>简体中文</strong></p>

<p align="center">
  <a href="https://www.npmjs.com/package/dsh-grill-deck"><img alt="npm 版本" src="https://img.shields.io/npm/v/dsh-grill-deck?label=npm&logo=npm" /></a>
  <a href="https://github.com/ZYL-star-source/dsh-grill-deck/blob/main/LICENSE"><img alt="许可证：MIT" src="https://img.shields.io/badge/License-MIT-yellow.svg" /></a>
</p>

<p align="center">给 DeepSeek Harness 的追问模式：不用逐字打答案，在弹卡上点选项。</p>

## 背景
内置grilling、grill-me、grill-with-docs等skill，基于DSH原生选项卡的选择器。让你不再需要一个一个答案输入内容；享受点点点的快感。

<p align="center">
  <a href="https://raw.githubusercontent.com/ZYL-star-source/dsh-grill-deck/main/docs/screenshots/answer-card.png"><img src="https://raw.githubusercontent.com/ZYL-star-source/dsh-grill-deck/main/docs/screenshots/answer-card.png" alt="一轮问题以弹卡呈现：题干、两个带权衡说明的选项、推荐标记、补充说明输入框，底部是跳过与提交" width="880" /></a>
</p>

## 安装

```sh
dsh plugin --profile web add dsh-grill-deck
```

装完重启 DeepSeek Harness。

## 用法

<p align="center">
  <img src="https://raw.githubusercontent.com/ZYL-star-source/dsh-grill-deck/main/docs/screenshots/composer-menu.png" alt="输入框右侧的 dsh-grill-deck 下拉：关、追问、追问并生成文档" width="880" />
</p>

模式按会话生效，A 会话开着追问时，B 会话不受影响。

## 已答轮次

<p align="center">
  <img src="https://raw.githubusercontent.com/ZYL-star-source/dsh-grill-deck/main/docs/screenshots/answered-round.png" alt="对话里右对齐的「Grill 问答 · 已答」气泡：逐题列出问题与所选答案，底部是时间与复制" width="880" />
</p>

提交一轮后，对话里会留下一个右对齐的「Grill 问答 · 已答」气泡，逐题列出问题和你给出的答案，跳过的题会标注出来，底部是时间和复制。它不是一条新消息，而是从这一轮的工具调用与结果派生出来的：刷新、切换会话、换浏览器都还在，过程分组折叠后也仍然可见，也不会额外喂给模型。升级之前答过的轮次，同样是这个显示。

### 点开看每题全文

<p align="center">
  <img src="https://raw.githubusercontent.com/ZYL-star-source/dsh-grill-deck/main/docs/screenshots/answer-detail.png" alt="点击气泡里的问题会弹出浮层：问题正文、全部选项与权衡说明，以及记录下来的答案" width="880" />
</p>

点击气泡里的任意一题，会弹出该题的完整内容：问题正文（支持最小 Markdown）、全部选项及权衡说明、以及你当时给出的答案；题干带淡蓝提示可点。按 Esc、点击外部、滚动或窗口尺寸变化都会关闭。旧版 DSH 没有会话节点 API 时气泡会跳过，工具调用行保留行内问答列表。

## 配置

<p align="center">
  <img src="https://raw.githubusercontent.com/ZYL-star-source/dsh-grill-deck/main/docs/screenshots/settings-language.png" alt="设置页的 Grill 问答卡：选项语言可选跟随界面语言、中文或 English" width="720" />
</p>

插件界面的语言有两个来源：设置页里的用户偏好，和部署补丁层里的默认值。用户偏好优先；补丁层的改动 DSH 会热加载，但存过的偏好仍然压过它。

偏好路由跑在 DSH 的浏览器信任栅栏之后（`connection.requestRejection`）：先做 Host/Origin 校验，再校验已签名的浏览器会话 cookie，别处打开的网页会拿到 401/403。旧版 DSH 没有该服务时，退回插件自己的同源检查。

| 取值 | 下拉选项 |
|---|---|
| `auto`（默认） | 跟随界面语言 |
| `zh` | 关 / 追问 / 追问并生成文档 |
| `en` | Off / Interview / Interview + Docs |

这个设置管的是插件自己渲染的文字：设置页的标题和说明、触发器上的模式词和 tooltip、下拉选项、工具调用行。问题卡由 DSH 提供，跳过和提交按钮不由插件控制；命令返回的文字和注入会话的指令也按各自的固定措辞。

## 它怎么工作

模式指令不是存下来的开关，每次组装请求时现算。没开模式时这段是空的，不占 token。

开启和关闭都会写进会话日志，界面上的状态从日志推导出来。重启或者恢复会话之后，界面显示和模型行为仍然一致。

每道题的 `id` 只用来把答案对回题目。模型漏写了，插件按位置补 `q1`、`q2`……而不是拒掉整轮。

## 已知边界

- fork 出来的会话会继承父会话的模式。
- 指令只是提示，它改变模型被告知的工作方式，不限制任何工具。
- 参数由模型自己写。那份 JSON 一旦坏掉（字符串里混进没转义的引号），这一轮就到不了卡片；原样再发一次即可，会话历史不会丢。

## 许可证

[MIT](./LICENSE)
