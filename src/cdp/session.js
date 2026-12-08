// Persistent DevTools sessions. The browser shows a debugging banner while one is attached.
import { isAgentWindow } from "../core/agent-window.js";
import { requireDebugger } from "../core/browser.js";

const DOMAINS = ["Page", "Runtime", "Network", "Log", "DOM"];
const attached = new Set();
const detachListeners = new Set();

export const isAttached = (tabId) => attached.has(tabId);
export const onDetached = (listener) => detachListeners.add(listener);
// Input and screenshots can stall when a window is not being drawn, so they time out.
const STALLS = /^(Input\.|Page\.captureScreenshot)/;
export function send(tabId, method, params = {}) {
  const sent = chrome.debugger.sendCommand({ tabId }, method, params);
  if (!STALLS.test(method)) return sent;
  return new Promise((resolve, reject) => {
    const error = Error(`${method} timed out; is the window minimized?`);
    const timer = setTimeout(() => reject(error), 15000);
    sent.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

function forget(tabId) {
  attached.delete(tabId);
  for (const listener of detachListeners) listener(tabId);
}

chrome.debugger?.onDetach.addListener(({ tabId }) => forget(tabId));

export async function attach(tabId) {
  requireDebugger();
  if (attached.has(tabId)) return;
  try {
    await chrome.debugger.attach({ tabId }, "1.3");
  } catch (error) {
    // After a service worker restart the session may still be ours.
    if (!/already attached/i.test(error.message)) throw error;
    await send(tabId, "Runtime.enable");
  }
  attached.add(tabId);
  for (const domain of DOMAINS) await send(tabId, `${domain}.enable`);
  const { windowId } = await chrome.tabs.get(tabId);
  if (!(await isAgentWindow(windowId))) return;
  // Pages behave as focused, and clicks never open a native file dialog over the user's work.
  await send(tabId, "Emulation.setFocusEmulationEnabled", { enabled: true });
  await send(tabId, "Page.setInterceptFileChooserDialog", { enabled: true });
}

export async function detach(tabId) {
  await chrome.debugger?.detach({ tabId }).catch(() => {});
  forget(tabId);
}

export async function detachAll() {
  await Promise.all([...attached].map(detach));
}

// Attaches for one operation and detaches again unless a session was already open.
export async function once(tabId, work) {
  const keep = attached.has(tabId);
  await attach(tabId);
  try {
    return await work();
  } finally {
    if (!keep) await detach(tabId);
  }
}
