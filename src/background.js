// Service worker entry point: wiring only. Logic lives in core/, api/, bridge.js and events.js.
import { getConfig, setEnabled } from "./core/config.js";
import { handleRequest } from "./core/router.js";
import { startEvents, subscribe } from "./events.js";
import { startBridge } from "./bridge.js";
import { startBranding } from "./branding.js";
import { startTiming } from "./core/timing.js";
import { startIndicator } from "./core/indicator.js";
import { startTasks } from "./core/tasks.js";
import { startLifecycle } from "./lifecycle.js";
import { startPrompts } from "./core/prompt.js";
import { startSecrets } from "./core/secrets.js";
import { startRecorder } from "./cdp/recorder.js";

startBranding();
startEvents();
startTiming();
startIndicator();
startTasks();
startRecorder();
startPrompts();
startSecrets();
startLifecycle();
startBridge();

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "agent.rpc" || sender.id !== chrome.runtime.id) return;
  handleRequest(message).then(sendResponse);
  return true;
});

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== "agent.events" || port.sender?.id !== chrome.runtime.id) return;
  const unsubscribe = subscribe((event) => port.postMessage(event));
  port.onDisconnect.addListener(unsubscribe);
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "toggle-agent-control") return;
  const { enabled } = await getConfig();
  await setEnabled(!enabled);
});
