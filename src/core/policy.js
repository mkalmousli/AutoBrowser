// Origin allowlist. An empty list allows everything.
// Entries: "*", "https://example.com", or "*.example.com" (subdomains over http/https).

export const isRestricted = (config) => config.allowedOrigins.length > 0;

// Extension pages are always off limits: agents must not operate Settings or confirmations.
const isExtensionPage = (url) => /^\s*(view-source:)?((chrome|moz)-)?extension:/i.test(url ?? "");

export function isAllowed(url, config) {
  if (isExtensionPage(url)) return false;
  if (!isRestricted(config)) return true;
  try {
    const { protocol, origin, hostname } = new URL(url);
    if (protocol !== "http:" && protocol !== "https:") return false;
    return config.allowedOrigins.some(
      (rule) =>
        rule === "*" ||
        rule === origin ||
        (rule.startsWith("*.") && hostname.endsWith(rule.slice(1))),
    );
  } catch {
    return false;
  }
}

export function assertUrl(url, config) {
  if (!/^[a-z][a-z0-9+.-]*:/i.test(url ?? "")) throw Error(`URL must be absolute: ${url}`);
  if (/^\s*javascript:/i.test(url ?? "")) throw Error("javascript: URLs are not allowed");
  if (!isAllowed(url ?? "", config)) throw Error(`Origin is not allowed: ${url || "unknown"}`);
}

// Cookie domains have no scheme, so either scheme may satisfy the rule.
export function isHostAllowed(domain, config) {
  const host = String(domain).replace(/^\./, "");
  return isAllowed(`https://${host}`, config) || isAllowed(`http://${host}`, config);
}

export function isTabAllowed(tab, config) {
  if (isExtensionPage(tab.url) || isExtensionPage(tab.pendingUrl)) return false;
  if (!isAllowed(tab.url || tab.pendingUrl || "", config)) return false;
  return !tab.pendingUrl || isAllowed(tab.pendingUrl, config);
}

// Blocks methods that cannot be confined to the allowlist.
export function assertUnrestricted(what, config) {
  if (isRestricted(config)) throw Error(`${what} is unavailable while an origin allowlist is set`);
}
