// Method registry. Add a method to one of these modules and it is routed and documented.
// Shape: { "area.name": { summary, params, run(params, { config, call }), whenDisabled? } }
import { agent } from "./agent.js";
import { tabs } from "./tabs.js";
import { organize } from "./organize.js";
import { capture } from "./capture.js";
import { windows } from "./windows.js";
import { pageRead } from "./page-read.js";
import { pageAct } from "./page-act.js";
import { pageScript } from "./page-script.js";
import { navigation } from "./navigate.js";
import { inspect } from "./inspect.js";
import { upload } from "./upload.js";
import { autofill } from "./autofill.js";
import { taskMethods } from "./tasks.js";
import { screenshot } from "./screenshot.js";
import { debug } from "./debugger.js";
import { cookies } from "./cookies.js";
import { bookmarks } from "./bookmarks.js";
import { history } from "./history.js";
import { downloads } from "./downloads.js";
import { data } from "./data.js";

const modules = [
  agent, taskMethods, tabs, organize, capture, windows, pageRead, pageAct, pageScript, navigation,
  inspect, upload, autofill, screenshot, debug, cookies, bookmarks, history, downloads, data,
];

export const methods = Object.assign({}, ...modules);

export function describe(name) {
  const names = name ? [name] : Object.keys(methods);
  return names.map((key) => {
    if (!Object.hasOwn(methods, key)) throw Error(`Unknown method: ${key}`);
    const { summary, params } = methods[key];
    return { method: key, summary, params };
  });
}
