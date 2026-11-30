<h1 align="center">dsh-grill-deck</h1>

<p align="center"><strong>English</strong> · <a href="https://github.com/ZYL-star-source/dsh-grill-deck/blob/main/README.zh-CN.md">简体中文</a></p>

<p align="center">
  <a href="https://www.npmjs.com/package/dsh-grill-deck"><img alt="npm version" src="https://img.shields.io/npm/v/dsh-grill-deck?label=npm" /></a>
  <a href="https://github.com/ZYL-star-source/dsh-grill-deck/blob/main/LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-yellow.svg" /></a>
</p>

<p align="center">A grilling mode for DeepSeek Harness: answer on a card instead of typing.</p>

<p align="center">
  <a href="https://raw.githubusercontent.com/ZYL-star-source/dsh-grill-deck/main/docs/screenshots/answer-card.png"><img src="https://raw.githubusercontent.com/ZYL-star-source/dsh-grill-deck/main/docs/screenshots/answer-card.png" alt="One round as an answer card: the question, two options with their trade-offs, the recommended marker, a note field, and skip / submit actions" width="880" /></a>
</p>

## Background

With grill-me, every answer has to be typed out. The interview itself is useful; the typing is what makes people stop halfway through.

This plugin is built on the `grilling`, `grill-me` and `grill-with-docs` skills. It keeps the same interview and moves the answering onto DSH's option card: the model still asks, you click. Each question gets 2–5 options with the recommended one first, and you can add a note or skip. A round only covers what can be decided now; the next one comes after you answer.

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
| `/dsh-grill-deck grill-me` | Turn the interview mode on |
| `/dsh-grill-deck grill-with-docs` | Interview, and maintain `GLOSSARY.md` / ADRs as you go |
| `/dsh-grill-deck off` | Turn it off |
| `/dsh-grill-deck` | Report the current mode, without changing it |

The mode is per session. Turning it on in one conversation leaves the others alone.

## Configuration

<p align="center">
  <img src="https://raw.githubusercontent.com/ZYL-star-source/dsh-grill-deck/main/docs/screenshots/settings-language.png" alt="The Grill Q&A Card settings page: Options language can follow the interface language, or be 中文 or English" width="720" />
</p>

The plugin's interface language is set in two layers:

| Layer | Where | Applies |
|---|---|---|
| User preference | **Settings → Grill Q&A Card** (stored in `$DSH_HOME/dsh-grill-deck/config.json`) | this machine, immediately |
| Deployment default | the plugin's `optionsLanguage` Cordis config | the whole deployment / profile |

The user preference wins over the deployment default. Open Settings → Grill Q&A Card, pick 跟随界面语言 / 中文 / English and save; the composer dropdown follows right away, with no page refresh.

The deployment default goes in a DSH patch-layer file, either `$DSH_HOME/cordis.patch.yml` (all profiles) or one profile's own `cordis.patch.yml`:

```yaml
- id: dsh-grill-deck
  name: dsh-grill-deck
  config:
    optionsLanguage: en
```

DSH hot-reloads that patch layer. A saved user preference still wins over it.

| Value | Dropdown options |
|---|---|
| `auto` (default) | Follow the interface language |
| `zh` | 关 / 追问 / 追问并生成文档 |
| `en` | Off / Interview / Interview + Docs |

The setting covers the text this plugin renders: the settings page title and hint, the mode word and tooltip on the trigger, the dropdown options, and the tool-call row. The answer card belongs to DSH — its skip and submit buttons are the host's — and the command's reply text and the injected instruction keep their own wording.

## How it works

The mode instruction is not a stored flag. It is produced when a request is assembled, and when the mode is off the text is empty, so an unused mode costs no tokens.

Turning the mode on or off is written to the session log, and the state in the interface is derived from it. After a restart or a resume, the UI and the model still agree.

## Known limits

- A forked session inherits its parent's mode.
- The instruction is a hint. It changes what the model is told to do; it does not restrict any tool.

## License

[MIT](./LICENSE)
