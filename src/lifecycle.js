// Auto-disable timer and cleanup when control is turned off.
import { AUTO_DISABLE_ALARM, getConfig, setEnabled } from "./core/config.js";
import { detachAll } from "./cdp/session.js";

async function expire() {
  const { enabled } = await getConfig();
  const stored = await chrome.storage.local.get("enabled");
  if (!enabled && stored.enabled) await setEnabled(false);
}

export function startLifecycle() {
  chrome.alarms.onAlarm.addListener((alarm) => alarm.name === AUTO_DISABLE_ALARM && expire());
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.enabled?.newValue === false) detachAll();
  });
  expire();
}
