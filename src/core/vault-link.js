// Requests from the extension to the host's vault. Kept apart to avoid import cycles.
let port = null;
let nextId = 1;
const waiting = new Map();

export function setVaultPort(next) {
  port = next;
  if (next) return;
  for (const { reject } of waiting.values()) reject(Error("Native host disconnected"));
  waiting.clear();
}

export function vaultReply({ id, result, error }) {
  const request = waiting.get(id);
  waiting.delete(id);
  if (error) request?.reject(Error(error));
  else request?.resolve(result);
}

export function vault(op, data) {
  if (!port) return Promise.reject(Error("Native host is not connected"));
  return new Promise((resolve, reject) => {
    const id = nextId++;
    waiting.set(id, { resolve, reject });
    port.postMessage({ type: "vault", id, op, data });
  });
}
