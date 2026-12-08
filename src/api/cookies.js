// Cookies, limited to allowed hosts.
import { assertUrl, isHostAllowed, isRestricted } from "../core/policy.js";

const KEY = { url: "string", name: "string", storeId: "string?" };

function assertDomain(domain, config) {
  if (domain && !isHostAllowed(domain, config)) throw Error("Cookie domain is not allowed");
}

export const cookies = {
  "cookies.list": {
    summary: "List cookies by url, domain or name",
    params: { url: "string?", domain: "string?", name: "string?", storeId: "string?" },
    run: async (params, { config }) => {
      if (params.url !== undefined) assertUrl(params.url, config);
      assertDomain(params.domain, config);
      const found = await chrome.cookies.getAll(params);
      if (!isRestricted(config)) return found;
      return found.filter((cookie) => isHostAllowed(cookie.domain, config));
    },
  },
  "cookies.get": {
    summary: "Get one cookie",
    params: KEY,
    run: (params, { config }) => {
      assertUrl(params.url, config);
      return chrome.cookies.get(params);
    },
  },
  "cookies.set": {
    summary: "Set a cookie; details as in chrome.cookies.set",
    params: { details: "object" },
    run: ({ details }, { config }) => {
      assertUrl(details.url, config);
      assertDomain(details.domain, config);
      return chrome.cookies.set(details);
    },
  },
  "cookies.remove": {
    summary: "Remove a cookie",
    params: KEY,
    run: (params, { config }) => {
      assertUrl(params.url, config);
      return chrome.cookies.remove(params);
    },
  },
};
