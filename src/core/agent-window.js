// Keeps agents out of the user's way. Rule: never focus a window, and only switch tabs
// inside windows that agents opened themselves.
import { requireDebugger, unfocused } from "./browser.js";

const KEY = "agentWindows";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function ids() {
  return (await chrome.storage.session.get({ [KEY]: [] }))[KEY];
}

export const isAgentWindow = async (windowId) => (await ids()).includes(windowId);

export async function openWindow(options = {}) {
  const previous = await chrome.windows.getLastFocused().catch(() => null);
  const created = await chrome.windows.create({ ...options, ...unfocused });
  await chrome.storage.session.set({ [KEY]: [...(await ids()), created.id] });
  // Some window managers focus new windows anyway; hand focus back if the browser had it.
  if (previous?.focused) await chrome.windows.update(previous.id, { focused: true });
  return created;
}

// Makes a tab visible if that cannot disturb the user. Returns whether it is visible.
export async function show(tab) {
  if (tab.active) return true;
  if (!(await isAgentWindow(tab.windowId))) return false;
  await chrome.tabs.update(tab.id, { active: true });
  await sleep(150);
  return true;
}

export async function mustShow(tab) {
  requireDebugger(); // only real input and Chromium screenshots need this
  if (await show(tab)) return;
  const fix = "ask the user to click it, or use an agent window (abr windows.create url=...)";
  throw Error(`Tab ${tab.id} is hidden, and this needs it visible: ${fix}`);
}
