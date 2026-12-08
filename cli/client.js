// Minimal client for the native host. Importable by Node-based agents.
import { connect } from "node:net";
import { encodeLine, readLines } from "../native/framing.js";
import { liveProfiles, readProfile } from "../native/registry.js";
import { defaultProfile } from "./profiles.js";

const HINT = "Is the extension installed, enabled, and the host registered?";

async function resolveProfile(name) {
  const wanted = name ?? process.env.AUTOBROWSER_PROFILE ?? defaultProfile();
  const live = await liveProfiles();
  if (wanted && !live.includes(wanted)) throw Error(`Profile "${wanted}" is not connected`);
  if (!wanted && !live.length) throw Error(`No browser is connected. ${HINT}`);
  if (!wanted && live.length > 1) throw Error(`Choose -p: ${live.join(", ")}`);
  return readProfile(wanted ?? live[0]);
}

function open({ address }, onMessage, onError) {
  const socket = connect(address);
  socket.on("error", (e) => onError(Error(`Cannot reach the browser: ${e.code}. ${HINT}`)));
  readLines(socket, (line) => onMessage(JSON.parse(line)));
  return socket;
}

export async function call(method, params = {}, { profile, timeoutMs = 300000 } = {}) {
  const entry = await resolveProfile(profile);
  return new Promise((resolve, reject) => {
    const done = (error, result) => {
      clearTimeout(timer);
      socket.destroy();
      if (error) reject(error);
      else resolve(result);
    };
    const timer = setTimeout(() => done(Error("Request timed out")), timeoutMs);
    const socket = open(entry, (r) => done(r.error && Error(r.error), r.result), done);
    socket.on("close", () => done(Error("Connection closed before a reply")));
    socket.write(encodeLine({ id: 1, token: entry.token, method, params }));
  });
}

export async function watch(onEvent, onError, { profile } = {}) {
  const entry = await resolveProfile(profile);
  const socket = open(entry, (m) => m.event && onEvent(m.event), onError);
  socket.on("close", () => onError(Error("Connection closed")));
  socket.write(encodeLine({ id: 1, token: entry.token, method: "events.subscribe" }));
}
