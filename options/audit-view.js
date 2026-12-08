import { readAudit } from "../src/core/audit.js";

const element = (tag, text, className = "") => {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
};

export async function renderAudit(container) {
  const rows = (await readAudit()).map(({ method, ok, time, origin, tabId }) => {
    const where = [origin, tabId == null ? "" : `tab ${tabId}`].filter(Boolean).join(" · ");
    const row = element("div", "", "row");
    row.append(
      element("b", `${method} · ${ok ? "ok" : "failed"}`),
      element("span", where, "where"),
      element("span", new Date(time).toLocaleString()),
    );
    return row;
  });
  container.replaceChildren(...(rows.length ? rows : [element("p", "No operations yet.")]));
}
