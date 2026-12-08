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

## Configuration

<p align="center">
  <img src="https://raw.githubusercontent.com/ZYL-star-source/dsh-grill-deck/main/docs/screenshots/settings-language.png" alt="The Grill Q&A Card settings page: Options language can follow the interface language, or be 中文 or English" width="720" />
</p>

The plugin's interface language comes from two places: a user preference in the settings page, and a deployment default in a patch layer. The user preference wins; DSH hot-reloads the patch layer, but a saved preference still overrides it.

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
