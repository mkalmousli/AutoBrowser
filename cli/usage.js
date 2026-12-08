import { COMMANDS } from "./commands.js";

export const usage = () =>
  [
    "abr <command> [args] [-t tabId] [-p profile|all] [--json] [--max chars]",
    ...Object.entries(COMMANDS).map(([name, [args]]) => `  ${name} ${args}`.trimEnd()),
    "  events",
    "  <area.method> [key=value ... | '{json}']   any API method",
    "  help [area.method|all]                     method parameters",
    "  profiles",
    "  profile add|start|rm|use <name> [url] [--browser brave|chromium|chrome] [--bin path]",
    "  install [--browser name|firefox] [--id extensionId] [--keep-banner]",
    "  uninstall [--purge]",
    "  update [on|off]    install the latest signed release; toggle auto-update",
    "  version",
    "  banner hide|show   the browser's debugging bar",
    "target: @ref from snap, or a CSS selector. Without -t the active tab is used.",
  ].join("\n");
