// Terse text output to save agent tokens. --json bypasses all of this.
const cut = (text, size) => (text.length > size ? `${text.slice(0, size - 1)}…` : text);
const empty = (v) => v === undefined || v === null || v === "";

function compact(value) {
  if (value === null || typeof value !== "object") return String(value);
  if (Array.isArray(value)) return value.map(compact).join("\n") || "(none)";
  const pairs = Object.entries(value)
    .filter(([, v]) => !empty(v))
    .map(([k, v]) => `${k}=${typeof v === "object" ? JSON.stringify(v) : v}`);
  return pairs.join(" ") || "ok";
}

const tab = (t) =>
  `${t.id}${t.active ? "*" : ""} ${cut(t.title ?? "", 50)} | ${cut(t.url ?? "", 80)}`;
const done = (r) => {
  if (r?.dialog) return `ok dialog ${compact(r.dialog)}`;
  return r?.synthetic ? "ok (synthetic)" : "ok";
};
const page = (r) => `${r.tabId} ${cut(r.title ?? "", 60)} | ${r.url}`;

const FORMATS = {
  "tabs.list": (rows) => rows.map(tab).join("\n") || "(none)",
  "tabs.create": (t) => String(t.id),
  "tabs.activate": done,
  "task.list": (rows) =>
    rows.map((t) => `${t.task} ${t.color} ${t.tabs.join(",")}`).join("\n") || "(none)",
  "tabs.close": done,
  "tabs.group": (g) => `group ${g.id}`,
  "groups.list": (rows) => rows.map((g) => `${g.id} ${g.color} ${g.title}`).join("\n") || "(none)",
  "windows.list": (rows) => rows.map((w) => `${w.id}${w.focused ? "*" : ""} ${w.type}`).join("\n"),
  "page.goto": page,
  "page.back": page,
  "page.forward": page,
  "page.snapshot": (r) => `tab ${r.tabId} ${r.title}\n${r.snapshot}`,
  "page.read": (r) =>
    [`${r.title} | ${r.url}`, r.text, ...r.frames.map((f) => f.text)]
      .filter(Boolean)
      .join("\n")
      .replace(/\n\s*\n+/g, "\n"),
  "page.find": ({ matches }) =>
    matches.map((m) => `${m.ref} ${m.tag.toLowerCase()} ${cut(m.text ?? "", 80)}`).join("\n") ||
    "(none)",
  "page.click": done,
  "page.hover": done,
  "page.type": done,
  "page.key": done,
  "page.select": done,
  "page.console": (r) => r.entries.map((e) => `${e.level} ${e.text}`).join("\n") || "(none)",
  "page.network": (r) =>
    r.entries
      .map((e) => `${e.status ?? e.error ?? "..."} ${e.method} ${cut(e.url, 120)}`)
      .join("\n") || "(none)",
  "agent.help": (rows) =>
    rows
      .map((m) => {
        const params = Object.entries(m.params).map(([k, v]) => `${k}:${v}`);
        return `${m.method} ${params.join(" ")} # ${m.summary}`;
      })
      .join("\n"),
};

export function format(method, result, max = 8000) {
  const text = (FORMATS[method] ?? compact)(result);
  if (text.length <= max) return text;
  return `${text.slice(0, max)}\n…${text.length - max} more chars (--max N)`;
}
