const $ = (selector) => document.querySelector(selector);
const id = new URLSearchParams(location.search).get("id");
const key = `confirm:${id}`;
const { [key]: request = { title: "This request expired" } } =
  await chrome.storage.session.get(key);

$("#title").textContent = request.title;
$("#details").textContent = request.details ?? "";

if (request.secretLabel) {
  $("#secret-row").hidden = false;
  $("#secret-label").textContent = request.secretLabel;
  $("#secret").required = true;
  $("#secret").focus();
}
const reply = (ok) =>
  chrome.runtime.sendMessage({
    type: "confirm.reply",
    id,
    ok,
    secret: ok ? $("#secret").value : "",
  });

$("#deny").onclick = () => reply(false);
$("form").onsubmit = (event) => {
  event.preventDefault();
  reply(true);
};
