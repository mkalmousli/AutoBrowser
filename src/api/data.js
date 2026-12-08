// Agent scratch storage and browsing data. Agent keys are prefixed so settings stay untouchable.
import { assertUrl, isRestricted } from "../core/policy.js";

const PREFIX = "agent:";
const ORIGIN_TYPES = [
  "cache", "cacheStorage", "cookies", "fileSystems", "indexedDB", "localStorage", "serviceWorkers",
];
const prefixed = (keys) => keys.map((key) => PREFIX + key);

export const data = {
  "storage.get": {
    summary: "Read agent-stored values (all when keys is omitted)",
    params: { keys: "array?" },
    run: async ({ keys }) => {
      const stored = await chrome.storage.local.get(keys ? prefixed(keys) : null);
      const mine = Object.entries(stored).filter(([key]) => key.startsWith(PREFIX));
      return Object.fromEntries(mine.map(([key, value]) => [key.slice(PREFIX.length), value]));
    },
  },
  "storage.set": {
    summary: "Store values",
    params: { values: "object" },
    run: async ({ values }) => {
      const entries = Object.entries(values).map(([key, value]) => [PREFIX + key, value]);
      await chrome.storage.local.set(Object.fromEntries(entries));
      return { saved: true };
    },
  },
  "storage.remove": {
    summary: "Delete stored values",
    params: { keys: "array" },
    run: async ({ keys }) => {
      await chrome.storage.local.remove(prefixed(keys));
      return { removed: true };
    },
  },
  "browsingData.clear": {
    summary: "Clear the named data types, e.g. types: { cache: true }",
    params: { types: "object", since: "number?", origins: "array?" },
    run: async ({ types, since = 0, origins }, { config }) => {
      if (types.passwords) throw Error("Clearing passwords is not allowed");
      if (isRestricted(config)) {
        if (!origins?.length) throw Error("origins is required while an allowlist is set");
        origins.forEach((origin) => assertUrl(origin, config));
        const wide = Object.keys(types).filter((t) => types[t] && !ORIGIN_TYPES.includes(t));
        if (wide.length) throw Error(`Cannot be limited to origins: ${wide.join(", ")}`);
      }
      await chrome.browsingData.remove(origins ? { since, origins } : { since }, types);
      return { cleared: true };
    },
  },
};
