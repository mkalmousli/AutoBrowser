// Shows that an agent is controlling this page: colored frame, label and tab icon.
// Removes itself after `ms`, even if the extension stops. Requires dom.js.
(() => {
  const AB = globalThis.AB;

  const icon = (color) => {
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">` +
      `<rect width="32" height="32" rx="8" fill="${color}"/>` +
      `<path d="M9 6v19l5-5 3 7 4-2-3-7h7z" fill="#fff"/></svg>`;
    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
  };

  function swapIcon(color) {
    AB.icons ??= [...document.querySelectorAll('link[rel~="icon"]')];
    AB.icons.forEach((link) => link.remove());
    AB.icon ??= Object.assign(document.createElement("link"), { rel: "icon" });
    AB.icon.href = icon(color);
    document.head?.append(AB.icon);
  }

  function restoreIcon() {
    if (!AB.icon) return;
    AB.icon.remove();
    // A page without its own link needs one briefly, or the browser keeps ours.
    const fallback = Object.assign(document.createElement("link"), { rel: "icon" });
    fallback.href = "/favicon.ico";
    document.head?.append(...(AB.icons.length ? AB.icons : [fallback]));
    AB.icon = AB.icons = undefined;
  }

  AB.hideAgent = () => {
    clearTimeout(AB.hideTimer);
    AB.overlay?.remove();
    AB.overlay = undefined;
    AB.hideCursor?.();
    restoreIcon();
  };

  AB.showAgent = (color, label, ms) => {
    AB.overlay?.remove();
    const host = document.createElement("div");
    host.setAttribute("data-abr", "");
    host.setAttribute("aria-hidden", "true");
    const root = host.attachShadow({ mode: "closed" });
    const frame = document.createElement("div");
    frame.style.cssText =
      "position:fixed;inset:0;pointer-events:none;z-index:2147483647;" +
      `border:4px solid ${color};box-shadow:inset 0 0 18px ${color};box-sizing:border-box`;
    const tag = document.createElement("div");
    tag.textContent = label;
    tag.style.cssText =
      "position:absolute;top:0;left:50%;transform:translateX(-50%);padding:4px 14px;" +
      `border-radius:0 0 10px 10px;background:${color};color:#fff;` +
      "font:600 12px system-ui,sans-serif;white-space:nowrap";
    frame.append(tag);
    root.append(frame);
    document.documentElement.append(host);
    AB.overlay = host;
    swapIcon(color);
    clearTimeout(AB.hideTimer);
    AB.hideTimer = setTimeout(AB.hideAgent, ms);
  };
})();
