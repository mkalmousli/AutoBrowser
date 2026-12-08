// Native messaging frames (4-byte length + JSON) and newline-delimited JSON for the socket.
import { endianness } from "node:os";

const LE = endianness() === "LE";

export function encodeFrame(message) {
  const body = Buffer.from(JSON.stringify(message));
  const header = Buffer.alloc(4);
  if (LE) header.writeUInt32LE(body.length);
  else header.writeUInt32BE(body.length);
  return Buffer.concat([header, body]);
}

export function readFrames(stream, onMessage) {
  let buffer = Buffer.alloc(0);
  stream.on("data", (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    while (buffer.length >= 4) {
      const size = LE ? buffer.readUInt32LE() : buffer.readUInt32BE();
      if (buffer.length < size + 4) break;
      onMessage(JSON.parse(buffer.subarray(4, size + 4).toString()));
      buffer = buffer.subarray(size + 4);
    }
  });
}

export function readLines(stream, onLine) {
  let pending = [];
  stream.setEncoding("utf8");
  stream.on("data", (chunk) => {
    const parts = chunk.split("\n");
    pending.push(parts[0]);
    for (const part of parts.slice(1)) {
      const line = pending.join("");
      pending = [part];
      if (line.trim()) onLine(line);
    }
  });
}

export const encodeLine = (message) => `${JSON.stringify(message)}\n`;
