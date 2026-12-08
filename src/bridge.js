// Connects to the native host (native/host.js) while agent control is enabled.
import { getConfig } from "./core/config.js";
import { handleRequest } from "./core/router.js";
import { subscribe } from "./events.js";
import { setVaultPort, vaultReply } from "./core/vault-link.js";

const HOST = "com.autobrowser.host";
const ALARM = "bridge-reconnect";
let port = null;
let unsubscribe = null;

const setStatus = (bridge) => chrome.storage.session.set({ bridge });

function close() {
  unsubscribe?.();
  unsubscribe = null;
  port?.disconnect();
  port = null;
  setVaultPort(null);
}

function open(profile) {
  const current = chrome.runtime.connectNative(HOST);
  port = current;
  setVaultPort(current);
  current.onMessage.addListener(async (message) => {
    if (message.type === "vault") return vaultReply(message);
    // An update replaced the files; reloading reads them from disk.
    if (message.type === "reload") return chrome.runtime.reload();
    // The host may have added a suffix to keep profile names unique.
    if (message.type === "ready") return setStatus({ connected: true, profile: message.profile });
    const response = await handleRequest(message);
    if (port === current) current.postMessage(response);
  });
  current.onDisconnect.addListener(() => {
    const cause = current.error ?? chrome.runtime.lastError; // Firefox uses port.error
    const error = cause?.message ?? "Host disconnected";
    if (port !== current) return;
    port = null;
    close();
    setStatus({ connected: false, error });
  });
  unsubscribe = subscribe((event) => current.postMessage({ type: "event", event }));
  current.postMessage({ type: "hello", profile });
  setStatus({ connected: true });
}

async function sync() {
  const { enabled, profile } = await getConfig();
  if (enabled && !port) open(profile);
  if (!enabled) {
    close();
    await setStatus({ connected: false });
  }
}

export function startBridge() {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (changes.profile) close();
    if (changes.enabled || changes.profile) sync();
  });
  chrome.alarms.onAlarm.addListener((alarm) => alarm.name === ALARM && sync());
  chrome.alarms.create(ALARM, { periodInMinutes: 1 });
  chrome.runtime.onStartup.addListener(sync);
  sync();
}
