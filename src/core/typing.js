// Types with an uneven rhythm and, in ordinary prose, the odd typo that gets corrected.
import { between, chance, human, keyDelay, sleep } from "./timing.js";
import { insertText, press } from "../cdp/input.js";

const SLOW_LIMIT = 200;
const ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];

function neighbor(character) {
  const row = ROWS.find((keys) => keys.includes(character));
  const at = row.indexOf(character);
  return row[at === 0 ? 1 : at - 1];
}

export function chunks(text, humanize) {
  if (!humanize) return [text];
  const characters = [...text];
  const rest = characters.slice(SLOW_LIMIT).join("").match(/[\s\S]{1,40}/g) ?? [];
  return [...characters.slice(0, SLOW_LIMIT), ...rest];
}

// Never in addresses, codes or single words, where a stray character could matter.
const isProse = (text) => text.trim().split(/\s+/).length >= 4 && !/[@/\\\d]/.test(text);

const isKey = (part) => part.length === 1 && part !== "\n" && part !== "\t";

async function mistype(tabId, character) {
  const wrong = await press(tabId, neighbor(character), between(35, 90));
  if (wrong) return wrong;
  await sleep(human(180, 450));
  const dialog = await press(tabId, "Backspace", between(40, 90));
  await sleep(human(90, 220));
  return dialog;
}

// Real key events for single characters; text insertion for newlines, emoji and chunks.
export async function typeReal(tabId, text, humanize) {
  if (!humanize) return insertText(tabId, text);
  const prose = isProse(text);
  let previous = "";
  for (const part of chunks(text, true)) {
    await sleep(keyDelay(part[0], previous));
    let dialog = null;
    if (prose && /^[a-z]$/.test(part) && chance(0.025)) dialog = await mistype(tabId, part);
    dialog ??= isKey(part)
      ? await press(tabId, part, between(35, 105))
      : await insertText(tabId, part);
    if (dialog) return dialog;
    previous = part.at(-1);
  }
  return null;
}

// For hidden tabs: `write` appends one part to the field.
export async function typeSynthetic(text, humanize, write) {
  let previous = "";
  for (const [index, part] of chunks(text, humanize).entries()) {
    if (humanize) await sleep(keyDelay(part[0], previous));
    await write(part, index);
    previous = part.at(-1);
  }
}
