// Runs inside the host: checks for a release daily, and reloads the extension once the files
// on disk are newer than what it started with and no agent is busy.
import { autoUpdates, managed, update, versionOf } from "../cli/update.js";

const DAY = 24 * 60 * 60000;
const QUIET = 60000;

export function startAutoUpdate(relay, reload) {
  if (!managed()) return;
  const started = versionOf();
  const check = () => {
    if (!autoUpdates()) return;
    update().catch((error) => console.error(`update: ${error.message}`));
  };
  const apply = () => {
    try {
      if (versionOf() !== started && relay.idleFor() > QUIET) reload();
    } catch {} // files are being swapped right now
  };
  setTimeout(check, 30000).unref();
  setInterval(check, DAY).unref();
  setInterval(apply, QUIET).unref();
}
