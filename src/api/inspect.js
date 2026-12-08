// Debugger sessions, console and network logs, dialogs.
import { isAllowed } from "../core/policy.js";
import { targetTab } from "../core/tabs.js";
import { attach, detach, isAttached, send } from "../cdp/session.js";
import { state } from "../cdp/recorder.js";

async function session(tabId, config) {
  const tab = await targetTab({ tabId }, config);
  const already = isAttached(tab.id);
  await attach(tab.id);
  const data = state(tab.id);
  data.url ||= tab.url;
  return { id: tab.id, data, already };
}

const logs = (kind, urlKey) => ({
  summary: `Captured ${kind} entries (recording starts at page.attach)`,
  params: { tabId: "int?", limit: "int?", clear: "boolean?" },
  run: async ({ tabId, limit = 100, clear }, { config }) => {
    const { id, data, already } = await session(tabId, config);
    const rows = data[kind].filter((row) => isAllowed(row[urlKey], config)).slice(-limit);
    if (clear) data[kind].length = 0;
    return { tabId: id, recordingStartedNow: !already, entries: rows };
  },
});

export const inspect = {
  "page.attach": {
    summary: "Attach the debugger so logs and dialogs are captured",
    params: { tabId: "int?" },
    run: async ({ tabId }, { config }) => ({ attached: (await session(tabId, config)).id }),
  },
  "page.detach": {
    summary: "Detach the debugger and drop captured logs",
    params: { tabId: "int" },
    run: async ({ tabId }) => {
      await detach(tabId);
      return { detached: tabId };
    },
  },
  "page.console": logs("console", "pageUrl"),
  "page.network": logs("network", "url"),
  "page.dialog": {
    summary: "Show the open alert/confirm/prompt; pass accept to answer it",
    params: { tabId: "int?", accept: "boolean?", promptText: "string?" },
    run: async ({ tabId, accept, promptText }, { config }) => {
      const { id, data } = await session(tabId, config);
      const dialog = data.dialog;
      if (accept === undefined) return { dialog };
      await send(id, "Page.handleJavaScriptDialog", { accept, promptText });
      data.dialog = null;
      return { handled: dialog, accepted: accept };
    },
  },
};
