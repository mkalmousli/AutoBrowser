// Saves binary results to files so agents do not have to handle base64.
import { writeFileSync } from "node:fs";
import { extname } from "node:path";

const payload = (item) => item?.dataUrl?.split(",")[1] ?? item?.data;

function numbered(path, index) {
  const extension = extname(path);
  return `${path.slice(0, path.length - extension.length)}-${index}${extension}`;
}

function save(item, path) {
  const base64 = payload(item);
  if (!base64) return item;
  writeFileSync(path, Buffer.from(base64, "base64"), { mode: 0o600 });
  const { dataUrl, data, ...rest } = item;
  return { ...rest, file: path };
}

export function writeOutput(result, path) {
  if (Array.isArray(result)) return result.map((item, i) => save(item, numbered(path, i + 1)));
  if (!payload(result)) throw Error("--out: this result has no binary data");
  return save(result, path);
}
