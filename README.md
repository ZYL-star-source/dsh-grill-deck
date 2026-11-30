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

## Why dsh-grill-deck

A plan reviewed by a single "sounds good to me" is not a reviewed plan. Grilling works — asking one frontier question at a time, with real options and real trade-offs — but typing out every answer is slow enough that people stop doing it.

- **One switch, per session.** The `dsh-grill-deck` dropdown sits in the composer; the mode applies to that conversation only. Other sessions are untouched.
- **Answer by clicking.** Each round the model calls `grill_round` with the whole frontier: 2–5 options per question, the recommended one first, an optional free-text note. No typing required.
- **A design tree, not a questionnaire.** The mode instructs the model to ask only what is now decidable, then advance — instead of dumping twenty questions at once.
- **Survives a restart.** The mode lives in a session projection folded from the log, so after a restart or resume the UI and the model agree on what is armed.

## Install

```sh
dsh plugin --profile web add dsh-grill-deck
```

Restart DeepSeek Harness after installing.

## Usage

| Command | Effect |
|---|---|
| `/dsh-grill-deck grill-me` | Arm the interview mode |
| `/dsh-grill-deck grill-with-docs` | Interview, and maintain `GLOSSARY.md` / ADRs as you go |
| `/dsh-grill-deck off` | Disarm |
| `/dsh-grill-deck` | Report the current mode (no change) |

The mode is per session: arming it in one conversation leaves every other conversation alone.

## How it works

The mode instruction is not a stored flag — it is a prompt section resolved on every request:

- The host keeps an in-memory `armed` map per session. `systemPrompt.section('dsh-grill-deck:mode')` takes a `text` function that returns an empty string when the session is not armed, so an unused mode costs **zero tokens**.
- `/dsh-grill-deck` appends two log-only events, `command/run` and `command/done`.
- The `grillMode` session projection folds those two events and pushes `{ mode }` to the client. The dropdown is driven entirely by that projection — no extra queries.
- On restart the plugin replays the armed mode from the projection, so the UI and the model cannot disagree.

## Known limits

- The three strings in `MODE_SWITCH_TEXTS` are a **persistence contract**: `command/done.text` is replayed and parsed. Changing the wording requires bumping `stateVersion`, and must not be localized.
- A forked session inherits its parent's mode.
- The instruction is soft: it changes what the model is told to do, it does not restrict any tool.

## Develop

```sh
node --test --experimental-test-isolation=none
```

The fold logic (`foldGrillMode`, `parseModeText`) is exported as pure functions; `test/fold.test.js` covers pairing, out-of-order settlement, unknown wording, a crashed pending command, and full-log replay.

## License

[MIT](./LICENSE)
