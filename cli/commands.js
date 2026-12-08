// Short commands. Each maps arguments to [method, params]. `t` is the -t tab id.
import { resolve } from "node:path";

// "@qx7" is a snapshot ref; anything else is a CSS selector.
const target = (value) => {
  if (!value) throw Error("Missing target (@ref or CSS selector)");
  return value.startsWith("@") ? { ref: value } : { selector: value };
};
const taskName = (o) => o.task ?? process.env.ABR_TASK;
const ids = (values) => values.map(Number);
const onTab = (method) => (_, o) => [method, { tabId: o.t }];
const need = (value, what) => {
  if (value === undefined) throw Error(`Missing ${what}`);
  return value;
};
const scrollBy = (value = "down") => ({ down: 600, up: -600 })[value] ?? Number(value);

export const COMMANDS = {
  status: ["", () => ["agent.status", {}]],
  tabs: ["", () => ["tabs.list", {}]],
  open: [
    "[url] [--task name] [--color c]",
    ([url], o) => ["tabs.create", { url, task: taskName(o), color: o.color }],
  ],
  tasks: ["", () => ["task.list", {}]],
  done: ["[task]", ([task], o) => ["task.done", { task: task ?? taskName(o) }]],
  style: [
    "<task> [--name new] [--color c] [--expand|--collapse]",
    ([task], o) => {
      const collapsed = o.collapse ? true : o.expand ? false : undefined;
      const change = { name: o.name, color: o.color, collapsed };
      return ["task.update", { task: need(task, "task"), ...change }];
    },
  ],
  close: ["<id>...", (a) => ["tabs.close", { tabIds: ids(a) }]],
  activate: ["<id>", ([id]) => ["tabs.activate", { tabId: Number(need(id, "tab id")) }]],
  windows: ["", () => ["windows.list", {}]],
  groups: ["", () => ["groups.list", {}]],
  group: ["<title> <id>...", ([title, ...a]) => ["tabs.group", { title, tabIds: ids(a) }]],
  go: ["<url>", ([url], o) => ["page.goto", { tabId: o.t, url: need(url, "url") }]],
  back: ["", onTab("page.back")],
  forward: ["", onTab("page.forward")],
  snap: ["[--max N]", (_, o) => ["page.snapshot", { tabId: o.t }]],
  text: ["", (_, o) => ["page.read", { tabId: o.t, maxHtml: 0 }]],
  find: ["<css>", ([selector], o) => ["page.find", { tabId: o.t, selector, limit: 20 }]],
  click: ["<target>", ([x], o) => ["page.click", { tabId: o.t, ...target(x) }]],
  hover: ["<target>", ([x], o) => ["page.hover", { tabId: o.t, ...target(x) }]],
  type: [
    "<target> <text> [--submit] [--append]",
    ([x, ...words], o) => [
      "page.type",
      {
        tabId: o.t, ...target(x), text: words.join(" "), clear: !o.append, submit: o.submit,
      },
    ],
  ],
  login: [
    "[--user name] [--submit]",
    (_, o) => ["page.autofill", { tabId: o.t, user: o.user, submit: o.submit }],
  ],
  key: ["<Enter|Control+a|...>", ([key], o) => ["page.key", { tabId: o.t, key }]],
  select: [
    "<target> <value>",
    ([x, value], o) => ["page.select", { tabId: o.t, ...target(x), value }],
  ],
  scroll: ["[down|up|px]", ([v], o) => ["page.scroll", { tabId: o.t, y: scrollBy(v) }]],
  wait: [
    "[--text T] [--sel CSS] [--state visible|attached|hidden]",
    (_, o) => ["page.wait", { tabId: o.t, text: o.text, selector: o.sel, state: o.state }],
  ],
  shot: [
    "[file] [--full] [--el target]",
    (_, o) => [
      "page.screenshot",
      { tabId: o.t, fullPage: o.full, ...(o.el ? target(o.el) : {}) },
    ],
  ],
  pdf: ["[file]", onTab("page.pdf")],
  upload: [
    "<target> <file>...",
    ([x, ...files], o) => [
      "page.upload",
      { tabId: o.t, ...target(x), files: files.map((file) => resolve(file)) },
    ],
  ],
  eval: ["<js>", (a, o) => ["page.evaluate", { tabId: o.t, expression: a.join(" ") }]],
  dialog: [
    "[accept|dismiss] [text]",
    ([action, promptText], o) => {
      if (action && !["accept", "dismiss"].includes(action)) throw Error("accept or dismiss");
      const accept = action && action === "accept";
      return ["page.dialog", { tabId: o.t, accept, promptText }];
    },
  ],
  console: ["", onTab("page.console")],
  network: ["", onTab("page.network")],
};
