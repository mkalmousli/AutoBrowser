// PDF and raw DevTools Protocol access.
import { assertUnrestricted } from "../core/policy.js";
import { targetTab } from "../core/tabs.js";
import { once, send } from "../cdp/session.js";

export const debug = {
  "page.pdf": {
    summary: "Print a page to PDF; returns { data } as base64",
    params: { tabId: "int?", options: "object?" },
    run: async ({ tabId, options = {} }, { config }) => {
      const tab = await targetTab({ tabId }, config);
      return once(tab.id, () => send(tab.id, "Page.printToPDF", options));
    },
  },
  "debugger.command": {
    summary: "One raw DevTools command (only without an origin allowlist)",
    params: { tabId: "int", method: "string", params: "object?" },
    // Raw CDP can navigate anywhere and read all cookies, so it cannot be confined.
    run: ({ tabId, method, params = {} }, { config }) => {
      assertUnrestricted("debugger.command", config);
      // These domains reach other targets, including extension pages.
      if (/^(Target|Browser)\./.test(method)) throw Error(`${method} is not allowed`);
      return once(tabId, () => send(tabId, method, params));
    },
  },
};
