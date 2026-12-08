// Click an install command to copy it.
for (const block of document.querySelectorAll("pre.copy")) {
  block.title = "Copy";
  block.addEventListener("click", async () => {
    await navigator.clipboard.writeText(block.textContent.trim());
    block.classList.add("done");
    setTimeout(() => block.classList.remove("done"), 1500);
  });
}
