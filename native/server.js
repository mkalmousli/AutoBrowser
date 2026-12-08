// Socket side of the host: authenticates clients and matches replies to requests.
import { timingSafeEqual } from "node:crypto";
import { createServer } from "node:net";
import { encodeFrame, encodeLine, readLines } from "./framing.js";

const MAX_TO_BROWSER = 1024 * 1024;

const same = (a, b) =>
  typeof a === "string" && a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export function createRelay(token, toBrowser) {
  const pending = new Map();
  const subscribers = new Set();
  let nextId = 1;
  let lastActive = Date.now();

  function request(client, line) {
    lastActive = Date.now();
    const reply = (message) => client.write(encodeLine(message));
    let message;
    try {
      message = JSON.parse(line);
    } catch {
      return reply({ error: "Invalid JSON" });
    }
    const { id, method, params } = message ?? {};
    if (!same(message?.token, token)) return reply({ id, error: "Bad token" });
    if (method === "events.subscribe") {
      subscribers.add(client);
      return reply({ id, result: { subscribed: true } });
    }
    const frame = encodeFrame({ id: nextId, method, params });
    if (frame.length > MAX_TO_BROWSER) return reply({ id, error: "Request is larger than 1 MB" });
    pending.set(nextId++, { reply, id });
    toBrowser(frame);
  }

  function fromBrowser(message) {
    if (message.type === "event") {
      for (const client of subscribers) client.write(encodeLine({ event: message.event }));
      return;
    }
    lastActive = Date.now();
    const waiting = pending.get(message.id);
    pending.delete(message.id);
    waiting?.reply({ ...message, id: waiting.id });
  }

  const server = createServer((client) => {
    readLines(client, (line) => request(client, line));
    client.on("error", () => {});
    client.on("close", () => subscribers.delete(client));
  });

  const idleFor = () => (pending.size ? 0 : Date.now() - lastActive);

  return { server, fromBrowser, idleFor };
}
