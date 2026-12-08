# Changelog

## 4.2

- Firefox add-on signed by Mozilla, with its own automatic updates.
- Firefox add-on ID is now `autobrowser@mkalmousli.github.io`; run `abr install` again.

## 4.1

- First public release: one-line installer, signed releases, automatic updates.
- `abr update [on|off]`, `abr version`, `install --keep-banner`.

## 4.0

- Firefox support: `abr install --browser firefox`.

## 3.9

- `install` hides the debugging bar; `abr banner hide|show`.

## 3.8

- Deeper humanizing: scrolling, reading pauses, typing rhythm and typos, mouse overshoot.

## 3.7

- Visible cursor, grouping of borrowed tabs, human-like pacing and per-site gaps.

## 3.6

- Tabs are visibly marked while an agent controls them.

## 3.5

- Removed all approval dialogs. Only the vault unlock window remains.

## 3.4

- Agent tabs live in your window, in a collapsed group per task; `abr done` closes them.

## 3.3

- Logo, state-aware toolbar icons, refreshed UI and banner.

## Changes in 3.0

- `abr` replaces `autobrowser` and the MCP server, with short commands and terse output.
- `install`, `uninstall` and profile commands. Refs are now short (`@qx7`).

## Changes in 2.1

- New: `page.snapshot`, `goto`, `back`, `forward`, `wait`, `hover`, `upload`, `attach`, `detach`,
  `console`, `network`, `dialog`; full-page and element screenshots; frames and shadow DOM.
- `page.click`, `page.type` and `page.key` now send real input (`synthetic: true` for the old way).
- Approval prompts, auto-disable, richer audit log, multiple profiles, Windows.
