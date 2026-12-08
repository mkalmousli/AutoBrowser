// Finds where a child frame sits inside its parent, even across origins. Requires dom.js.
(() => {
  const AB = globalThis.AB;
  AB.pending ??= new Map();

  AB.awaitChild = (token) => {
    const found = new Promise((resolve, reject) => {
      const done = () => removeEventListener("message", listener);
      const listener = (event) => {
        if (event.data?.abFrame !== token) return;
        done();
        const frame = [...AB.walk()].find((e) => e.contentWindow === event.source);
        if (!frame) return reject(Error("Frame element not found"));
        const box = frame.getBoundingClientRect();
        const style = getComputedStyle(frame);
        resolve({
          x: box.x + frame.clientLeft + parseFloat(style.paddingLeft),
          y: box.y + frame.clientTop + parseFloat(style.paddingTop),
        });
      };
      addEventListener("message", listener);
      setTimeout(() => {
        done();
        reject(Error("Frame did not answer"));
      }, 2000);
    });
    found.catch(() => {});
    AB.pending.set(token, found);
    return true;
  };

  AB.pingParent = (token) => {
    parent.postMessage({ abFrame: token }, "*");
    return true;
  };

  AB.childOffset = (token) => AB.pending.get(token).finally(() => AB.pending.delete(token));
})();
