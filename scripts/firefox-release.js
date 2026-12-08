// Builds the Firefox add-on, has Mozilla sign it, and writes the files Firefox updates from.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../native/paths.js";
import { buildFirefox, ID } from "../cli/firefox.js";
import { sign } from "./amo.js";

const { version } = JSON.parse(readFileSync(join(ROOT, "manifest.json"), "utf8"));
const built = buildFirefox();
if (!built) throw Error("The zip tool is required");
const signed = await sign(ID, version, readFileSync(built));

const releases = "https://github.com/mkalmousli/AutoBrowser/releases/download";
const update = {
  version,
  update_link: `${releases}/v${version}/autobrowser-firefox.xpi`,
  update_hash: `sha256:${createHash("sha256").update(signed).digest("hex")}`,
};
const updates = { addons: { [ID]: { updates: [update] } } };
writeFileSync(join(ROOT, "dist", "autobrowser-firefox.xpi"), signed);
writeFileSync(join(ROOT, "docs", "autobrowser.xpi"), signed);
writeFileSync(join(ROOT, "docs", "updates.json"), `${JSON.stringify(updates, null, 2)}\n`);
console.log(`signed ${ID} ${version}`);
