import { byId, status, copyText, downloadFile, readText } from "./common.js";
import { tools } from "./conversions.js";

const form = byId("utility");
const input = byId("utility-input");
const output = byId("utility-output");
const preview = byId("utility-preview");
const message = byId("utility-status");
const options = byId("utility-options");
const file = byId("utility-file");
const copy = byId("utility-copy");
const save = byId("utility-save");
const definition = tools[form.dataset.tool];
const controls = {};
let revision = 0;
let loadedFile;
let outputName = definition.filename || "结果.txt";

for (const field of definition.fields || []) {
  const [key, name, values, initial] = field;
  const label = document.createElement("label");
  label.htmlFor = "option-" + key;
  const caption = document.createElement("span");
  caption.id = "label-option-" + key;
  caption.textContent = name;
  label.append(caption);
  let control;
  if (Array.isArray(values)) {
    control = document.createElement("select");
    for (const [value, label] of values) control.add(new Option(label, value));
  } else {
    control = document.createElement("input");
    control.type = values;
    if (initial !== undefined) control.value = initial;
  }
  control.id = "option-" + key;
  control.setAttribute("aria-labelledby", caption.id);
  label.append(control);
  controls[key] = control;
  options.append(label);
}

input.placeholder = definition.example || "";
if (definition.initial) input.value = definition.initial;
byId("utility-file-label").hidden = definition.file === false;
if (definition.input === false) input.closest("label").hidden = true;

function clearOutput() {
  revision++;
  output.value = "";
  copy.disabled = save.disabled = true;
  preview.hidden = true;
  preview.replaceChildren();
  status(message);
}

form.addEventListener("input", (event) => {
  if (event.target === file) return;
  if (event.target === input) loadedFile = undefined;
  clearOutput();
});

file.addEventListener("change", async () => {
  const selected = file.files[0];
  file.value = "";
  if (!selected) return;
  clearOutput();
  const current = revision;
  try {
    if (definition.file === "binary") {
      loadedFile = selected;
      input.value = "";
      status(message, `已选文件 ${selected.name}`);
    } else {
      const text = await readText(selected, "auto");
      if (revision === current) input.value = text;
    }
  } catch (error) {
    if (revision === current) status(message, error.message, true);
  }
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearOutput();
  const current = revision;
  try {
    const values = Object.fromEntries(Object.entries(controls).map(([key, control]) => [key, control.value]));
    status(message, "正在处理…");
    const result = await definition.run(input.value, values, loadedFile);
    if (revision !== current) return;
    const data = typeof result === "string" ? { text: result } : result;
    output.value = data.text ?? "";
    copy.disabled = data.text === undefined;
    save.disabled = copy.disabled;
    outputName = data.filename || definition.filename || "结果.txt";
    if (data.preview) {
      preview.replaceChildren(data.preview);
      preview.hidden = false;
    }
    status(message, data.message || "处理完成。");
  } catch (error) {
    if (revision === current) status(message, error.message || "输入无效。", true);
  }
});

copy.addEventListener("click", async () => {
  try {
    await copyText(output.value);
    status(message, "已复制结果。");
  } catch (error) {
    status(message, error.message, true);
  }
});
save.addEventListener("click", () => downloadFile(output.value, outputName));
form.hidden = false;
