<h1 align="center">dsh-grill-deck</h1>

<p align="center"><strong>English</strong> · <a href="https://github.com/ZYL-star-source/dsh-grill-deck/blob/main/README.zh-CN.md">简体中文</a></p>

<p align="center">
  <a href="https://www.npmjs.com/package/dsh-grill-deck"><img alt="npm version" src="https://img.shields.io/npm/v/dsh-grill-deck?label=npm" /></a>
  <a href="https://www.npmjs.com/package/dsh-grill-deck"><img alt="npm downloads" src="https://img.shields.io/npm/dt/dsh-grill-deck?label=downloads%20total" /></a>
  <a href="https://github.com/ZYL-star-source/dsh-grill-deck/releases/latest"><img alt="GitHub release" src="https://img.shields.io/github/v/release/ZYL-star-source/dsh-grill-deck" /></a>
  <a href="https://github.com/ZYL-star-source/dsh-grill-deck"><img alt="GitHub stars" src="https://img.shields.io/github/stars/ZYL-star-source/dsh-grill-deck" /></a>
  <a href="https://github.com/ZYL-star-source/dsh-grill-deck/blob/main/LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-yellow.svg" /></a>
</p>

<p align="center"><strong>A relentless interview mode for DeepSeek Harness.</strong></p>
<p align="center">One switch in the composer. Every round arrives as an answer card you complete by clicking.</p>

<p align="center">
  <a href="https://raw.githubusercontent.com/ZYL-star-source/dsh-grill-deck/main/docs/screenshots/answer-card.png"><img src="https://raw.githubusercontent.com/ZYL-star-source/dsh-grill-deck/main/docs/screenshots/answer-card.png" alt="One round as an answer card: the question, two options with their trade-offs, the recommended marker, a note field, and skip / submit actions" width="880" /></a>
</p>

## Background

This plugin is built on the `grilling`, `grill-me` and `grill-with-docs` skills, moving the same interview flow onto DSH's native option cards. With grilling, every answer has to be typed out; on a card, you click it.

- The model puts the questions you can decide now into one round, 2–5 options each, recommended first
- Answers are clicks; add a note only when you want to, skip otherwise
- Only what is decidable now is asked; the next round comes after this one is settled

## Install

```sh
dsh plugin --profile web add dsh-grill-deck
```

Restart DeepSeek Harness after installing.

## Usage

<p align="center">
  <img src="https://raw.githubusercontent.com/ZYL-star-source/dsh-grill-deck/main/docs/screenshots/composer-menu.png" alt="The dsh-grill-deck dropdown at the right of the composer: Off, Interview, Interview + Docs" width="880" />
</p>

| Command | Effect |
|---|---|
| `/dsh-grill-deck grill-me` | Arm the interview mode |
| `/dsh-grill-deck grill-with-docs` | Interview, and maintain `GLOSSARY.md` / ADRs as you go |
| `/dsh-grill-deck off` | Disarm |
| `/dsh-grill-deck` | Report the current mode (no change) |

The mode is per session: arming it in one conversation leaves every other conversation alone.

## Configuration

<p align="center">
  <img src="https://raw.githubusercontent.com/ZYL-star-source/dsh-grill-deck/main/docs/screenshots/settings-language.png" alt="The Grill Q&A Card settings page: Options language can follow the interface language, or be 中文 or English" width="720" />
</p>

The language this plugin's interface uses is a two-layer setting:

| Layer | Where | Applies |
|---|---|---|
| User preference | **Settings → Grill Q&A Card** (stored in `$DSH_HOME/dsh-grill-deck/config.json`) | this machine, immediately |
| Deployment default | the plugin's `optionsLanguage` Cordis config | the whole deployment / profile |

The user preference wins over the deployment default. Open Settings → Grill Q&A Card, pick 跟随界面语言 / 中文 / English, press Save: the composer dropdown follows at once, no page refresh.

The deployment default lives in a DSH patch-layer file — `$DSH_HOME/cordis.patch.yml` (every profile) or one profile's own `cordis.patch.yml`:

```yaml
- id: dsh-grill-deck
  name: dsh-grill-deck
  config:
    optionsLanguage: en
```

DSH hot-reloads that patch layer; a saved user preference still wins over it.

| Value | Dropdown options |
|---|---|
| `auto` (default) | Follow the interface language |
| `zh` | 关 / 追问 / 追问并生成文档 |
| `en` | Off / Interview / Interview + Docs |

The setting covers every string this plugin renders: the settings page (title and hint), the mode word and tooltip on the trigger, the dropdown options, and the tool-call row. The answer card is DSH's own (its skip / submit buttons come from the host), and the command's reply text and the injected mode instruction keep their fixed wording.

## How it works

The mode instruction is not a stored flag; it is produced on every request assembly. When the mode is off, that text is empty, so an unused mode costs no tokens.

Arming and disarming are both recorded in the session log, and the state shown in the interface is derived from it. After a restart or a resume, what the UI shows and what the model does still agree.

## Known limits

- A forked session inherits its parent's mode.
- The instruction is soft: it changes what the model is told to do, it does not restrict any tool.

## License

[MIT](./LICENSE)
