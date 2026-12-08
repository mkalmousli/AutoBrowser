#!/usr/bin/env node
// Entry point. Output is terse on purpose; errors are one line with exit code 1.
import { parseArgs } from "node:util";
import { liveProfiles } from "../native/registry.js";
import { watch } from "./client.js";
import { banner } from "./banner.js";
import { install, uninstall } from "./install.js";
import { actions, list } from "./profiles.js";
import { run } from "./run.js";
import { updateCommand, versionOf } from "./update.js";
import { usage } from "./usage.js";

const text = { type: "string" };
const flag = { type: "boolean" };
const OPTIONS = {
  t: { type: "string", short: "t" },
  p: { type: "string", short: "p" },
  help: { type: "boolean", short: "h" },
  json: flag, submit: flag, append: flag, full: flag, purge: flag,
  "keep-banner": flag, version: flag,
  max: text, out: text, el: text, text, sel: text, state: text,
  browser: text, bin: text, id: text, user: text,
  task: text, color: text, name: text, expand: flag, collapse: flag,
};

function fail(error) {
  console.error(`error: ${error.message}`);
  process.exit(1);
}

async function onAll(command, args, options) {
  const names = await liveProfiles();
  if (!names.length) throw Error("No browser is connected");
  for (const name of names) {
    try {
      console.log(`== ${name}\n${await run(command, args, options, name)}`);
    } catch (error) {
      console.log(`== ${name}\nerror: ${error.message}`);
      process.exitCode = 1;
    }
  }
}

async function main() {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: OPTIONS });
  const [command, ...args] = positionals;
  const options = {
    ...values,
    t: values.t === undefined ? undefined : Number(values.t),
    max: values.max === undefined ? undefined : Number(values.max),
  };
  if (values.version || command === "version") return console.log(versionOf());
  if (values.help || !command) return console.log(usage());
  if (command === "update") return console.log(await updateCommand(args[0]));
  if (command === "install") return console.log(install(options));
  if (command === "uninstall") return console.log(uninstall(options));
  if (command === "banner") return console.log(banner(args[0]));
  if (command === "profiles") return console.log(await list());
  if (command === "profile") {
    const [action, name, url] = args;
    if (!Object.hasOwn(actions, action)) throw Error("profile add|start|rm|use <name>");
    return console.log(actions[action](name, options, url));
  }
  if (command === "events") {
    const print = (event) => console.log(JSON.stringify(event));
    return watch(print, fail, { profile: options.p });
  }
  if (options.p === "all") {
    // One output file cannot hold several results.
    if (["shot", "pdf"].includes(command) || options.out) throw Error("Pick one profile for files");
    return onAll(command, args, options);
  }
  console.log(await run(command, args, options, options.p));
}

main().catch(fail);
