<p align="center">
  <img src="assets/banner.svg" alt="AutoBrowser: your real browser, no leash" width="860">
</p>

<p align="center"><b>No site blocklist. No approval prompts. No lock-in.</b><br>
Your real, logged-in browser, driven by any local agent through one tiny CLI.</p>

<p align="center">
  <a href="https://mkalmousli.github.io/AutoBrowser/">Website</a> ·
  <a href="#install">Install</a> ·
  <a href="SECURITY.md">Security</a> ·
  <a href="https://github.com/mkalmousli/AutoBrowser/releases">Releases</a>
</p>

## Past the limits of Claude in Chrome

| | AutoBrowser | Claude in Chrome |
| --- | --- | --- |
| Blocked sites | None built in | [Some categories blocked][t] |
| Approval prompts | None | [For some sites and actions][s] |
| Agents | Anything that runs a command | Claude |
| Account | None; free, MIT | [Paid Anthropic plan][c] |
| Browsers | Brave, Chrome, Chromium, Firefox | [Chromium-based][c] |

As of December 2026; follow the links for current terms. AutoBrowser removes limits in the
*tool*: your agent still follows its own rules, websites may still detect automation, and the
browser still protects its internal pages ([LIMITS.md](LIMITS.md)). Independent project, not
affiliated with or endorsed by Anthropic.

[t]: https://support.claude.com/en/articles/12902405-claude-in-chrome-troubleshooting
[s]: https://support.claude.com/en/articles/12902428-using-claude-in-chrome-safely
[c]: https://code.claude.com/docs/en/chrome

## Install

Needs Node 18.11+ and OpenSSH. Linux and macOS:

```sh
curl -fsSL https://mkalmousli.github.io/AutoBrowser/install.sh | sh
```

Windows (PowerShell): `irm https://mkalmousli.github.io/AutoBrowser/install.ps1 | iex`

Then open `brave://extensions` (or `chrome://extensions`), turn on **Developer mode**,
**Load unpacked** `~/.local/share/autobrowser` (Windows: `%LOCALAPPDATA%\AutoBrowser`), and
click **Enable** in the popup. Try `abr tabs`. Tell your agent to read `AGENTS.md` there.

- **Updates** are automatic and signature-checked: daily while control is on, then the
  extension reloads when idle. `abr update` updates now; `abr update off` stops it.
- **Firefox**: add `-s -- --browser firefox` after `sh`, then open the
  [signed add-on](https://mkalmousli.github.io/AutoBrowser/autobrowser.xpi); it updates itself.
- **Debugging bar**: `abr banner hide` removes it, for **every** extension. Restart the browser.
- **From source**: clone, then `node cli/abr.js install` (hides the bar; `--keep-banner`
  keeps it) and load the folder. Update with `git pull`.
- **Remove**: `abr uninstall` (`--purge` deletes `abr` profiles), then the folder and extension.

## What you get

- **Compact** for agents: short commands, terse output, `@ref` element handles (`abr --help`).
- **Out of your way**: background tabs in one collapsed group per task; `abr done` closes them.
  In hidden tabs click and type are simulated; keys, hover and screenshots need a visible tab.
- **Visible**: a colored frame, cursor, tab icon and `AI` badge while an agent works.
- **Human pace** for mouse, scrolling and typing (Settings), no guarantee against detection.
- **Profiles**: create, launch and target several browsers.
- **Passwords**: Bitwarden fill that never returns the password to the agent.

## Profiles

```sh
abr profile add work        # new, separate browser profile (--browser, --bin)
abr profile start work      # launch it; click Enable in it
abr profile use work        # default for later commands
abr tabs -p work            # or -p all
```

Chrome ignores `--load-extension`, so load the extension by hand there.

## Bitwarden autofill

Install the [Bitwarden CLI](https://bitwarden.com/help/cli/), run `bw login`, run `abr install`
again, tick **Allow Bitwarden autofill** in Settings, then `abr login [--submit] -t ID`.
The session stays in the host's memory and is dropped after 15 idle minutes. After a fill,
scripting is blocked in that tab and the password is redacted. This reduces exposure but is not
a guarantee. Only the top frame on https (or localhost) is filled; no TOTP.

## Security

- **While control is enabled, any process running as your OS user can drive this browser.**
- **There are no approval prompts.** An agent can use cookies, upload files, delete data and
  fill saved logins without asking. A malicious page may try to steer it.
- Off by default, and turns off after 60 minutes. Agents cannot change settings.
- Optional origin allowlist (a guard rail, not a sandbox) and a local log of 100 requests.

---

Made and signed by [Mohamad Almousli](https://github.com/mkalmousli) · [MIT](LICENSE)
