import { getConfig, setAllowedOrigins, setPreferences } from "../src/core/config.js";
import { renderAudit } from "./audit-view.js";

const $ = (selector) => document.querySelector(selector);

async function renderSettings() {
  const config = await getConfig();
  $("#origins").value = config.allowedOrigins.join("\n");
  $("#autofill").checked = config.allowAutofill;
  $("#humanize").checked = config.humanize;
  $("#minutes").value = config.autoDisableMinutes;
  $("#profile").value = config.profile;
}

async function save(button, work) {
  const status = $(button).nextElementSibling;
  try {
    await work();
    await renderSettings();
    status.textContent = "Saved";
  } catch (error) {
    status.textContent = error.message;
  }
  setTimeout(() => (status.textContent = ""), 2500);
}

$("#save").onclick = () =>
  save("#save", () => setAllowedOrigins($("#origins").value.split("\n")));
$("#save-preferences").onclick = () =>
  save("#save-preferences", () =>
    setPreferences({
      allowAutofill: $("#autofill").checked,
      humanize: $("#humanize").checked,
      autoDisableMinutes: $("#minutes").value,
      profile: $("#profile").value.trim(),
    }),
  );

chrome.storage.onChanged.addListener((changes) => changes.audit && renderAudit($("#audit")));
renderSettings();
renderAudit($("#audit"));
