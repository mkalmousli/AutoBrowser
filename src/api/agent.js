// Discovery and status. These work even while control is disabled.
import { describe } from "./index.js";
import { EVENT_SOURCES } from "../event-sources.js";

export const agent = {
  "agent.help": {
    summary: "List all methods, or describe one",
    params: { method: "string?" },
    whenDisabled: true,
    run: ({ method }) => describe(method),
  },
  "agent.status": {
    summary: "Enabled state and origin allowlist (read-only; the user changes it in Settings)",
    params: {},
    whenDisabled: true,
    run: (_, { config }) => ({
      enabled: config.enabled,
      allowedOrigins: config.allowedOrigins,
      version: chrome.runtime.getManifest().version,
    }),
  },
  "agent.events": {
    summary: "Names of the events available to subscribers",
    params: {},
    whenDisabled: true,
    run: () => ({ events: Object.keys(EVENT_SOURCES) }),
  },
  "browser.getInfo": {
    summary: "User agent, platform and granted permissions",
    params: {},
    run: async () => ({
      userAgent: navigator.userAgent,
      platform: navigator.platform,
      permissions: await chrome.permissions.getAll(),
    }),
  },
  "permissions.list": {
    summary: "Permissions granted to the extension",
    params: {},
    run: () => chrome.permissions.getAll(),
  },
};
