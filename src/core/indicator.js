// Marks tabs while an agent works in them. Purely visual: failures never affect a request.
import { inFrame } from "./frames.js";
import { targetTab } from "./tabs.js";
import { borrow, BORROWED_TITLE, giveBack } from "./borrow.js";

const IDLE_MS = 30000;
// Matches Chrome's tab group colors, darkened where white text needs contrast.
const HEX = {
  grey: "#5f6368", blue: "#1a73e8", red: "#d93025", yellow: "#b06000", green: "#188038",
  pink: "#d01884", purple: "#9334e6", cyan: "#007b83", orange: "#c26401",
};
const BRAND = "#7a5cff";
const ACTS_ON_TAB = /^(page\.|tabs\.(create|update|reload|duplicate|capture$))/;
const CAPTURES = new Set(["page.screenshot", "page.pdf", "tabs.capture"]);
const active = new Map(); // tabId -> timer

const quietly = (promise) => promise.catch(() => {});

async function groupOf(tab) {
  return tab.groupId >= 0 ? chrome.tabGroups.get(tab.groupId) : null;
}

// Task groups show ● while working and ✦ while idle.
async function markGroup(group, working) {
  if (!group || !/^[✦●] /.test(group.title ?? "")) return;
  const title = `${working ? "●" : "✦"}${group.title.slice(1)}`;
  if (title !== group.title) await chrome.tabGroups.update(group.id, { title });
}

async function clear(tabId) {
  clearTimeout(active.get(tabId));
  active.delete(tabId);
  await quietly(chrome.action.setBadgeText({ tabId, text: "" }));
  await quietly(inFrame(tabId, 0, "hideAgent"));
  await quietly(giveBack(tabId));
  const tab = await chrome.tabs.get(tabId).catch(() => null);
  if (!tab) return;
  const group = await groupOf(tab).catch(() => null);
  const members = group ? await chrome.tabs.query({ groupId: group.id }) : [];
  if (!members.some((member) => active.has(member.id))) await quietly(markGroup(group, false));
}

async function mark(tabId) {
  clearTimeout(active.get(tabId));
  active.set(tabId, setTimeout(() => clear(tabId), IDLE_MS));
  await borrow(tabId);
  const group = await groupOf(await chrome.tabs.get(tabId)).catch(() => null);
  const color = HEX[group?.color] ?? BRAND;
  const task = group?.title === BORROWED_TITLE ? null : group?.title?.slice(2);
  const label = task ? `● Agent working: ${task}` : "● Agent is controlling this tab";
  await quietly(markGroup(group, true));
  await quietly(chrome.action.setBadgeBackgroundColor({ tabId, color }));
  await quietly(chrome.action.setBadgeText({ tabId, text: "AI" }));
  await quietly(inFrame(tabId, 0, "showAgent", color, label, IDLE_MS));
}

// Call before a method (no result) and after it (with the result).
export async function indicate(method, input, config, result) {
  if (!ACTS_ON_TAB.test(method) || method === "page.detach") return;
  try {
    const created = result?.id ?? result?.tabId;
    let tabId = input.tabId ?? (Number.isInteger(created) ? created : undefined);
    if (tabId === undefined && method.startsWith("page.")) {
      tabId = (await targetTab(input, config)).id;
    }
    if (tabId === undefined) return;
    // Screenshots and PDFs should show the page itself.
    if (result === undefined && CAPTURES.has(method)) await inFrame(tabId, 0, "hideAgent");
    else await mark(tabId);
  } catch {} // browser pages cannot be scripted
}

export function startIndicator() {
  // A new document loses the frame, so draw it again.
  chrome.webNavigation.onCompleted.addListener(({ tabId, frameId }) => {
    if (frameId === 0 && active.has(tabId)) mark(tabId);
  });
  chrome.tabs.onRemoved.addListener((tabId) => active.has(tabId) && clear(tabId));
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || changes.enabled?.newValue !== false) return;
    for (const tabId of [...active.keys()]) clear(tabId);
  });
}
