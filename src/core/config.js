// User-owned settings. Only the popup, options page and keyboard shortcut may write these.
// Agent methods must never write to these keys.
const DEFAULTS = {
  enabled: false,
  allowedOrigins: [],
  allowAutofill: false,
  humanize: true,
  autoDisableMinutes: 60, // 0 keeps control on until turned off
  disableAt: 0,
  profile: "default",
};

export const MAX_BATCH = 50;
export const AUTO_DISABLE_ALARM = "auto-disable";
export const PROFILE_PATTERN = /^[a-z0-9_-]{1,32}$/;

export async function getConfig() {
  const config = await chrome.storage.local.get(DEFAULTS);
  const expired = config.disableAt && Date.now() >= config.disableAt;
  return { ...config, enabled: config.enabled && !expired };
}

export async function setEnabled(enabled) {
  const { autoDisableMinutes } = await getConfig();
  const timed = enabled && autoDisableMinutes > 0;
  const disableAt = timed ? Date.now() + autoDisableMinutes * 60000 : 0;
  await chrome.storage.local.set({ enabled: Boolean(enabled), disableAt });
  if (timed) await chrome.alarms.create(AUTO_DISABLE_ALARM, { when: disableAt });
  else await chrome.alarms.clear(AUTO_DISABLE_ALARM);
}

export async function setAllowedOrigins(origins) {
  const allowedOrigins = origins.map((x) => x.trim().replace(/\/+$/, "")).filter(Boolean);
  await chrome.storage.local.set({ allowedOrigins });
}

export async function setPreferences({ autoDisableMinutes, profile, ...switches }) {
  if (!PROFILE_PATTERN.test(profile)) throw Error("Profile: 1-32 of a-z, 0-9, - or _");
  const minutes = Math.max(0, Math.floor(Number(autoDisableMinutes) || 0));
  const { allowAutofill, humanize } = switches;
  const next = { allowAutofill, humanize, autoDisableMinutes: minutes, profile };
  await chrome.storage.local.set(next);
  const { enabled } = await getConfig();
  if (enabled) await setEnabled(true);
}
