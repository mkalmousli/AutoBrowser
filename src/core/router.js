// The single path every request takes: enabled, validation, tab policy, handler, audit.
import { methods } from "../api/index.js";
import { getConfig } from "./config.js";
import { validate } from "./params.js";
import { checkTab } from "./tabs.js";
import { describeTarget, record } from "./audit.js";
import { guardScripting, scrub } from "./secrets.js";
import { indicate } from "./indicator.js";
import { pace } from "./timing.js";

export async function dispatch(name, params, config) {
  const method = Object.hasOwn(methods, name) ? methods[name] : null;
  if (!method) throw Error(`Unknown method: ${name}. Call agent.help for the list.`);
  if (!config.enabled && !method.whenDisabled) throw Error("Agent control is disabled");
  const input = validate(params, method.params);
  const ids = [...(input.tabIds ?? []), ...(input.tabId == null ? [] : [input.tabId])];
  for (const id of ids) await checkTab(id, config);
  await guardScripting(name, input, config);
  await pace(name, input, config);
  await indicate(name, input, config);
  const result = await method.run(input, { config, call: (n, p) => dispatch(n, p, config) });
  await indicate(name, input, config, result ?? null);
  return result;
}

// Always resolves to { id, result } or { id, error }.
export async function handleRequest({ id, method, params }) {
  const target = await describeTarget(params);
  try {
    const result = await dispatch(method, params, await getConfig());
    await record(method, true, target);
    return { id, result: await scrub(result ?? null) };
  } catch (error) {
    await record(method ?? "unknown", false, target);
    return { id, error: await scrub(String(error?.message ?? error)) };
  }
}
