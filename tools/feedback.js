const form = document.getElementById("tool-feedback");
const kind = document.getElementById("feedback-kind");
const tool = document.getElementById("feedback-tool");
const requested = new URLSearchParams(location.search).get("tool");

if (requested && Array.from(tool.options).some((option) => option.value === requested)) {
  tool.value = requested;
  kind.value = "improve";
}

const guest = document.getElementById("guest-feedback");
if (guest) {
  const base = guest.href;
  function updateGuestLink() {
    const url = new URL(base);
    url.searchParams.set("tool", tool.value);
    url.searchParams.set("kind", kind.value);
    guest.href = url.href;
  }
  tool.addEventListener("change", updateGuestLink);
  kind.addEventListener("change", updateGuestLink);
  updateGuestLink();
}

form.addEventListener("formdata", ({ formData }) => {
  const tag = form.dataset.feedbackTag;
  const prefix = `[${tag}]`;
  const title = formData.get("title").trim();
  if (title && !title.startsWith(prefix)) formData.set("title", `${prefix} ${title}`);

  const details = formData.get("body");
  const selected = tool.selectedOptions[0];
  const context = [
    tag,
    "反馈类型：" + kind.selectedOptions[0].textContent,
    "相关工具：" + selected.textContent,
  ];
  if (selected.dataset.url) context.push("工具页面：" + selected.dataset.url);
  formData.set("body", context.join("\n") + "\n\n" + details);
});

document.getElementById("feedback-options").hidden = false;
