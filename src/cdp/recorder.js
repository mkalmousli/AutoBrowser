// Collects console messages, network requests and dialogs from attached tabs.
import { onDetached } from "./session.js";

const LIMIT = 300;
const tabs = new Map();
const dialogWaiters = new Map();

export function state(tabId) {
  if (!tabs.has(tabId)) tabs.set(tabId, { console: [], network: [], dialog: null, url: "" });
  return tabs.get(tabId);
}

function push(list, row) {
  list.push(row);
  if (list.length > LIMIT) list.shift();
}

const text = (arg) => String(arg.value ?? arg.description ?? arg.type).slice(0, 2000);

const log = (data, level, message) =>
  push(data.console, { level, text: message, pageUrl: data.url, time: Date.now() });

const HANDLERS = {
  "Page.frameNavigated": (data, { frame }) => !frame.parentId && (data.url = frame.url),
  "Runtime.consoleAPICalled": (data, e) => log(data, e.type, e.args.map(text).join(" ")),
  "Runtime.exceptionThrown": (data, { exceptionDetails: e }) =>
    log(data, "exception", e.exception?.description ?? e.text),
  "Log.entryAdded": (data, { entry }) => log(data, entry.level, entry.text),
  "Network.requestWillBeSent": (data, { requestId, request, type }) =>
    push(data.network, { requestId, method: request.method, url: request.url, type }),
  "Network.responseReceived": (data, { requestId, response }) => {
    const row = data.network.find((r) => r.requestId === requestId);
    if (row) Object.assign(row, { status: response.status, mimeType: response.mimeType });
  },
  "Network.loadingFailed": (data, { requestId, errorText }) => {
    const row = data.network.find((r) => r.requestId === requestId);
    if (row) row.error = errorText;
  },
  "Page.javascriptDialogOpening": (data, { type, message, url }, tabId) => {
    data.dialog = { type, message, url };
    for (const resolve of dialogWaiters.get(tabId) ?? []) resolve(data.dialog);
  },
  "Page.javascriptDialogClosed": (data) => (data.dialog = null),
};

// A dialog blocks input commands, so stop waiting for them once one opens.
export function unlessDialog(tabId, work) {
  if (!dialogWaiters.has(tabId)) dialogWaiters.set(tabId, new Set());
  const waiters = dialogWaiters.get(tabId);
  let waiter;
  const opened = new Promise((resolve) => waiters.add((waiter = resolve)));
  return Promise.race([work.then(() => null), opened]).finally(() => waiters.delete(waiter));
}

export function startRecorder() {
  chrome.debugger?.onEvent.addListener(({ tabId }, method, params) => {
    HANDLERS[method]?.(state(tabId), params, tabId);
  });
  onDetached((tabId) => tabs.delete(tabId));
}
