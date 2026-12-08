// Parameter specs are strings: "type" (required) or "type?" (optional).
// Types: string, number, int, boolean, object, array, int[], any.

const CHECKS = {
  string: (v) => typeof v === "string",
  number: (v) => Number.isFinite(v),
  int: (v) => Number.isInteger(v),
  boolean: (v) => typeof v === "boolean",
  object: (v) => typeof v === "object" && !Array.isArray(v),
  array: (v) => Array.isArray(v),
  "int[]": (v) => Array.isArray(v) && v.length > 0 && v.every(Number.isInteger),
  any: () => true,
};

export function validate(params, spec) {
  if (!CHECKS.object(params ?? {})) throw Error("params must be an object");
  const input = params ?? {};
  for (const key of Object.keys(input)) {
    if (!Object.hasOwn(spec, key)) throw Error(`Unknown parameter: ${key}`);
  }
  const output = {};
  for (const [key, declared] of Object.entries(spec)) {
    const optional = declared.endsWith("?");
    const type = optional ? declared.slice(0, -1) : declared;
    const value = input[key];
    if (value === undefined || value === null) {
      if (!optional) throw Error(`Missing parameter: ${key} (${type})`);
      continue;
    }
    if (!CHECKS[type](value)) throw Error(`Parameter ${key} must be ${type}`);
    output[key] = value;
  }
  return output;
}
