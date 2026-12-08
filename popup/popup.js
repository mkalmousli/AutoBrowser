import { getConfig, setEnabled } from "../src/core/config.js";

const $ = (selector) => document.querySelector(selector);

async function render() {
  const { enabled, disableAt, profile } = await getConfig();
  const { bridge } = await chrome.storage.session.get("bridge");
  const connected = enabled && bridge?.connected;
  const until = disableAt ? ` until ${new Date(disableAt).toLocaleTimeString()}` : "";
  $("#status").textContent = enabled ? `Enabled${until}` : "Paused";
  $("#detail").textContent = !enabled
    ? "Agents cannot touch this browser"
    : connected
      ? `Connected as "${bridge.profile ?? profile}"`
      : `Native host: ${bridge?.error ?? "not connected"}`;
  $("#dot").className = connected ? "on" : enabled ? "waiting" : "";
  $("#state").classList.toggle("on", Boolean(connected));
  $("#toggle").setAttribute("aria-checked", String(enabled));
}

$("#toggle").onclick = async () => {
  const { enabled } = await getConfig();
  await setEnabled(!enabled);
};
$("#options").onclick = () => chrome.runtime.openOptionsPage();
$("#copy").onclick = async () => {
  await navigator.clipboard.writeText(chrome.runtime.id);
  $("#copy").textContent = "Copied";
  setTimeout(() => ($("#copy").textContent = "Copy ID"), 1500);
};
$("#version").textContent = `v${chrome.runtime.getManifest().version}`;
chrome.storage.onChanged.addListener(render);
render();
