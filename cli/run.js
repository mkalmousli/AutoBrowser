// Turns a command line into one API call and prints the result.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { FILES } from "../native/paths.js";
import { call } from "./client.js";
import { COMMANDS } from "./commands.js";
import { format } from "./format.js";
import { writeOutput } from "./output.js";

const parse = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

// Raw form: area.method key=value ... or a single JSON object.
function rawParams(args, tabId) {
  const base = tabId === undefined ? {} : { tabId };
  if (args[0]?.startsWith("{")) return { ...base, ...JSON.parse(args[0]) };
  const pairs = args.map((arg) => {
    const at = arg.indexOf("=");
    if (at < 1) throw Error(`Expected key=value: ${arg}`);
    return [arg.slice(0, at), parse(arg.slice(at + 1))];
  });
  return { ...base, ...Object.fromEntries(pairs) };
}

function request(command, args, options) {
  if (command.includes(".")) return [command, rawParams(args, options.t)];
  if (command === "help") {
    const [name] = args;
    return ["agent.help", name && name !== "all" ? { method: name } : {}];
  }
  if (!Object.hasOwn(COMMANDS, command)) throw Error(`Unknown command: ${command} (abr --help)`);
  return COMMANDS[command][1](args, options);
}

function filePath(command, args) {
  if (command !== "shot" && command !== "pdf") return null;
  if (args[0]) return args[0];
  mkdirSync(FILES, { recursive: true, mode: 0o700 });
  return join(FILES, `${Date.now()}.${command === "pdf" ? "pdf" : "png"}`);
}

export async function run(command, args, options, profile) {
  const [method, params] = request(command, args, options);
  if (method === "page.snapshot" && options.max) params.maxElements = 2000;
  const result = await call(method, params, { profile });
  const file = options.out ?? filePath(command, args);
  if (file) {
    const saved = writeOutput(result, file);
    return Array.isArray(saved) ? saved.map((s) => s.file ?? s.error).join("\n") : saved.file;
  }
  return options.json ? JSON.stringify(result) : format(method, result, options.max);
}
