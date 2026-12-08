// Limits what an agent can learn after autofill. A strong reduction, not a guarantee.
// State lives in session storage: memory only, and out of reach of agent methods.
import { targetTab } from "./tabs.js";

const SCRIPTING = new Set(["page.evaluate", "debugger.command"]);
const BINARY = new Set(["data", "dataUrl"]);

async function load() {
  const empty = { values: [], filled: [], scripted: [] };
  return (await chrome.storage.session.get({ secrets: empty })).secrets;
}
let queue = Promise.resolve();
function update(change) {
  queue = queue.then(async () => {
    const secrets = await load();
    change(secrets);
    await chrome.storage.session.set({ secrets });
  });
  return queue;
}

// Runs before a method: no scripting in tabs that received a password.
export async function guardScripting(method, params, config) {
  if (!SCRIPTING.has(method)) return;
  const { id } = await targetTab(params, config);
  if ((await load()).filled.includes(id)) {
    throw Error(`${method} is blocked in a tab after autofill; use another tab`);
  }
  await update((s) => s.scripted.includes(id) || s.scripted.push(id));
}

// A script could have planted a listener, so autofill needs a fresh document first.
export async function assertUnscripted(tabId) {
  if ((await load()).scripted.includes(tabId)) {
    throw Error("A script ran in this page; reload or navigate (abr go) before autofill");
  }
}

export const markFilled = (tabId, password) =>
  update((s) => {
    s.filled.push(tabId);
    if (password.length >= 4) s.values.push(password);
  });

// Removes filled passwords from anything returned to agents.
export async function scrub(value) {
  const { values } = await load();
  if (!values.length) return value;
  const forms = values.flatMap((v) => [v, encodeURIComponent(v), v.replaceAll("&", "&amp;")]);
  const clean = (item) => {
    if (typeof item === "string") {
      return forms.reduce((text, secret) => text.replaceAll(secret, "[redacted]"), item);
    }
    if (Array.isArray(item)) return item.map(clean);
    if (!item || typeof item !== "object") return item;
    const entries = Object.entries(item);
    return Object.fromEntries(entries.map(([k, v]) => [k, BINARY.has(k) ? v : clean(v)]));
  };
  return clean(value);
}

export function startSecrets() {
  chrome.webNavigation.onCommitted.addListener(({ tabId, frameId }) => {
    if (frameId === 0) update((s) => (s.scripted = s.scripted.filter((id) => id !== tabId)));
  });
}
