// A window only the user can operate (agents cannot touch extension pages).
// Closing it or waiting too long means "no".
import { unfocused } from "./browser.js";

const TIMEOUT_MS = 100000;
const waiting = new Map();

export function startPrompts() {
  chrome.runtime.onMessage.addListener((message, sender) => {
    const fromDialog = sender.url?.startsWith(chrome.runtime.getURL("confirm/"));
    if (message?.type === "confirm.reply" && fromDialog) waiting.get(message.id)?.settle(message);
  });
  chrome.windows.onRemoved.addListener((windowId) => {
    for (const entry of waiting.values()) {
      if (entry.windowId === windowId) entry.settle({ ok: false });
    }
  });
}

// request: { title, details, secretLabel? }. Resolves { ok, secret }.
export async function prompt(request) {
  const id = crypto.randomUUID();
  const key = `confirm:${id}`;
  await chrome.storage.session.set({ [key]: request });
  const entry = {};
  const answer = new Promise((resolve) => (entry.settle = resolve));
  waiting.set(id, entry);
  const timer = setTimeout(() => entry.settle({ ok: false }), TIMEOUT_MS);
  const window = await chrome.windows.create({
    url: chrome.runtime.getURL(`confirm/index.html?id=${id}`),
    type: "popup",
    ...unfocused,
    width: 460,
    height: 480,
  });
  entry.windowId = window.id;
  // Flash the taskbar and badge the icon instead of stealing focus.
  await chrome.windows.update(window.id, { drawAttention: true }).catch(() => {});
  await chrome.action.setBadgeText({ text: "!" });
  const reply = await answer;
  clearTimeout(timer);
  waiting.delete(id);
  if (!waiting.size) await chrome.action.setBadgeText({ text: "" });
  await chrome.storage.session.remove(key);
  await chrome.windows.remove(window.id).catch(() => {});
  return reply;
}
