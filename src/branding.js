// The toolbar icon is colored while control is on and grey while it is off.
import { getConfig } from "./core/config.js";

const icons = (state) =>
  Object.fromEntries([16, 32, 48, 128].map((size) => [size, `/icons/${state}-${size}.png`]));

async function paint() {
  const { enabled } = await getConfig();
  await chrome.action.setIcon({ path: icons(enabled ? "on" : "off") });
  await chrome.action.setTitle({ title: `AutoBrowser: ${enabled ? "enabled" : "paused"}` });
  await chrome.action.setBadgeBackgroundColor({ color: "#ffd166" });
}

export function startBranding() {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.enabled) paint();
  });
  chrome.runtime.onStartup.addListener(paint);
  paint();
}
