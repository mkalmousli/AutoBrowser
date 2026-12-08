// Draws where the agent's pointer is. Requires dom.js.
(() => {
  const AB = globalThis.AB;
  const ARROW =
    '<svg width="22" height="26" viewBox="0 0 22 26"><path d="M2 2v19l5-5 3 8 5-2-3-8h8z" ' +
    'fill="#7a5cff" stroke="#fff" stroke-width="1.6"/></svg>';

  function create() {
    const host = document.createElement("div");
    host.setAttribute("data-abr", "");
    host.setAttribute("aria-hidden", "true");
    host.style.cssText =
      "position:fixed;left:0;top:0;pointer-events:none;z-index:2147483647;width:0;height:0";
    const root = host.attachShadow({ mode: "closed" });
    const arrow = document.createElement("div");
    arrow.style.cssText = "position:absolute;left:-2px;top:-2px";
    arrow.append(new DOMParser().parseFromString(ARROW, "text/html").body.firstChild);
    root.append(arrow);
    document.documentElement.append(host);
    AB.cursor = { host, root };
    return AB.cursor;
  }

  const at = ({ x, y }) => `translate(${x}px, ${y}px)`;

  function ripple(root, point) {
    const ring = document.createElement("div");
    ring.style.cssText =
      `position:fixed;left:${point.x - 14}px;top:${point.y - 14}px;width:28px;height:28px;` +
      "border:3px solid #7a5cff;border-radius:50%;box-sizing:border-box";
    root.append(ring);
    const frames = [
      { transform: "scale(.3)", opacity: 1 },
      { transform: "scale(1.5)", opacity: 0 },
    ];
    ring.animate(frames, { duration: 500 }).onfinish = () => ring.remove();
  }

  AB.moveCursor = (path, click) => {
    const { host, root } = AB.cursor?.host.isConnected ? AB.cursor : create();
    const end = path.at(-1);
    const duration = path.reduce((total, step) => total + (step.ms ?? 0), 0);
    host.style.transform = at(end);
    const frames = path.map((step) => ({ transform: at(step) }));
    if (frames.length > 1) host.animate(frames, { duration });
    if (click) setTimeout(() => ripple(root, end), duration);
  };

  AB.hideCursor = () => {
    AB.cursor?.host.remove();
    AB.cursor = undefined;
  };
})();
