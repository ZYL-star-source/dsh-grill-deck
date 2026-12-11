<h1 align="center">dsh-grill-deck</h1>

<p align="center"><strong>English</strong> · <a href="https://github.com/ZYL-star-source/dsh-grill-deck/blob/main/README.zh-CN.md">简体中文</a></p>

<p align="center">
  <a href="https://www.npmjs.com/package/dsh-grill-deck"><img alt="npm version" src="https://img.shields.io/npm/v/dsh-grill-deck?label=npm&logo=npm" /></a>
  <a href="https://github.com/ZYL-star-source/dsh-grill-deck/blob/main/LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-yellow.svg" /></a>
</p>

<p align="center">A grilling mode for DeepSeek Harness: answer on a card instead of typing.</p>

## Background

It bundles the `grilling`, `grill-me` and `grill-with-docs` skills behind a selector built on DSH's native option cards. You stop typing answers one by one; you click them.

<p align="center">
  <a href="https://raw.githubusercontent.com/ZYL-star-source/dsh-grill-deck/main/docs/screenshots/answer-card.png"><img src="https://raw.githubusercontent.com/ZYL-star-source/dsh-grill-deck/main/docs/screenshots/answer-card.png" alt="One round as an answer card: the question, two options with their trade-offs, the recommended marker, a note field, and skip / submit actions" width="880" /></a>
</p>

## Install

```sh
dsh plugin --profile web add dsh-grill-deck
```

Restart DeepSeek Harness after installing.

## Usage

<p align="center">
  <img src="https://raw.githubusercontent.com/ZYL-star-source/dsh-grill-deck/main/docs/screenshots/composer-menu.png" alt="The dsh-grill-deck dropdown at the right of the composer: Off, Interview, Interview + Docs" width="880" />
</p>

The mode is per session: with one conversation in interview mode, another conversation is unaffected.

## Answered rounds

<p align="center">
  <img src="https://raw.githubusercontent.com/ZYL-star-source/dsh-grill-deck/main/docs/screenshots/answered-round.png" alt="A right-aligned Grill Q&A · Answered bubble in the transcript: each question with the answer that was chosen, plus the time and a copy action" width="880" />
</p>

After you submit a round, the transcript keeps a right-aligned `Grill Q&A · Answered` bubble with every question and the answer you gave; skipped questions are marked. It is derived from the round's tool call and result instead of being stored as a message, so it survives reloads, session switches and other browsers, stays visible while process groups are folded, and is not sent to the model. Rounds answered before the upgrade show up the same way.

### Read a question's full content

<p align="center">
  <img src="https://raw.githubusercontent.com/ZYL-star-source/dsh-grill-deck/main/docs/screenshots/answer-detail.png" alt="Clicking a question in the answered bubble opens a floating panel with the question detail, every option and its trade-off, and the recorded answer" width="880" />
</p>

Click a question in the bubble to open a floating panel with the full question detail, every option and its trade-off, and the answer you gave. The question text is tinted so the row reads as clickable. Escape, a click outside, scrolling, or a window resize closes the panel. On DSH builds without the conversation-node API the bubble is skipped and the tool-call row keeps its inline answer list.

## Configuration

<p align="center">
  <img src="https://raw.githubusercontent.com/ZYL-star-source/dsh-grill-deck/main/docs/screenshots/settings-language.png" alt="The Grill Q&A Card settings page: Options language can follow the interface language, or be 中文 or English" width="720" />
</p>

The plugin's interface language comes from two places: a user preference in the settings page, and a deployment default in a patch layer. The user preference wins; DSH hot-reloads the patch layer, but a saved preference still overrides it.

The preference route runs behind DSH's browser trust fence (`connection.requestRejection`): Host/Origin checks plus the signed browser-session cookie, so a page opened elsewhere receives 401 or 403. On older DSH builds without that service the plugin falls back to its own same-origin check.

| Value | Dropdown options |
|---|---|
| `auto` (default) | Follow the interface language |
| `zh` | 关 / 追问 / 追问并生成文档 |
| `en` | Off / Interview / Interview + Docs |

The setting covers the text this plugin renders: the settings page title and hint, the mode word and tooltip on the trigger, the dropdown options, and the tool-call row. The answer card is DSH's own, so its skip and submit buttons are not the plugin's; the command's reply text and the injected instruction keep their own wording.

## How it works

The mode instruction is not a stored flag. It is produced when a request is assembled, and when the mode is off that text is empty, so an unused mode costs no tokens.

Turning the mode on or off is written to the session log, and the state in the interface is derived from it. After a restart or a resume, the UI and the model still agree.

Each question carries an `id`, used only to match an answer back to its question. If the model omits one, the plugin fills it in by position (`q1`, `q2`, …) rather than rejecting the round.

## Known limits

- A forked session inherits its parent's mode.
- The instruction is a hint. It changes what the model is told to do; it does not restrict any tool.
- The model writes the `grill_round` arguments itself. If that JSON is malformed — an unescaped quote inside a string — the round ends before the card is shown; sending the same message again is enough, since the session history is intact.

## License

[MIT](./LICENSE)
