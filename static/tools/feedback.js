const kind = document.getElementById("feedback-kind");
const tool = document.getElementById("feedback-tool");
const guest = document.getElementById("guest-feedback");
const base = guest.href;
const requested = new URLSearchParams(location.search).get("tool");

if (requested && Array.from(tool.options).some((option) => option.value === requested)) {
  tool.value = requested;
  kind.value = "improve";
}

// Only send values from the catalog. Visitors enter their feedback directly in Feishu.
function updateGuestLink() {
  const url = new URL(base);
  const selected = tool.selectedOptions[0];
  url.searchParams.set("prefill_反馈类型", kind.selectedOptions[0].textContent);
  if (selected.value) {
    url.searchParams.set("prefill_相关工具", selected.textContent);
    url.searchParams.set("prefill_工具页面", selected.dataset.url);
  }
  guest.href = url.href;
}

tool.addEventListener("change", updateGuestLink);
kind.addEventListener("change", updateGuestLink);
window.addEventListener("pageshow", updateGuestLink);
updateGuestLink();
document.getElementById("feedback-options").hidden = false;
