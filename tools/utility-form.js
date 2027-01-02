import { t } from "./locale.js";
import { byId, status, copyText, downloadFile, readText } from "./common.js";
export function mountUtility(tools) {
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
  let resultBlob;
  const selectedFiles = [];
  const queue = document.createElement("ol");
  queue.className = "file-queue";

  if (definition.accept) file.accept = definition.accept;
  file.multiple = !!definition.multiple;
  function showFiles() {
    queue.replaceChildren();
    selectedFiles.forEach((item, index) => {
      const row = document.createElement("li");
      const name = document.createElement("span");
      name.textContent = item.name;
      row.append(name);
      for (const [label, dir] of [
        [t("上移", "Move up"), -1],
        [t("下移", "Move down"), 1],
        [t("移除", "Remove"), 0],
      ]) {
        if (dir && !definition.multiple) continue;
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = label;
        button.disabled = index + dir < 0 || index + dir >= selectedFiles.length;
        button.onclick = () => {
          clearOutput();
          const [entry] = selectedFiles.splice(index, 1);
          if (dir) selectedFiles.splice(index + dir, 0, entry);
          showFiles();
        };
        row.append(button);
      }
      queue.append(row);
    });
  }
  function addFiles(files) {
    if (!files.length) return;
    clearOutput();
    if (!definition.multiple && files.length > 1) return status(message, t("此工具一次处理一个文件。", "This tool processes one file at a time."), true);
    if (definition.multiple && files.length + selectedFiles.length > 100) return status(message, t("最多选择 100 份文件。", "Choose up to 100 files."), true);
    if (!definition.multiple) selectedFiles.length = 0;
    selectedFiles.push(...(definition.multiple ? files : files.slice(0, 1)));
    showFiles();
  }
  if (definition.accept?.includes("image/")) {
    document.addEventListener("paste", (event) => {
      const images = Array.from(event.clipboardData?.files || []).filter((item) =>
        item.type.startsWith("image/"),
      );
      if (images.length) {
        event.preventDefault();
        addFiles(images);
      }
    });
  }
  let outputName = definition.filename || t("结果.txt", "result.txt");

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
  if (definition.file === "batch") {
    const label = byId("utility-file-label");
    label.classList.add("batch-drop");
    label.firstChild.textContent = definition.multiple ? t("点击添加或拖入多个文件", "Choose or drop files here") : t("点击选择或拖入文件", "Choose or drop a file here");
    const note = document.createElement("span");
    const image = definition.accept?.includes("image/");
    note.textContent = image ? t("JPG、PNG、WebP · 支持粘贴图片", "JPG, PNG or WebP · You can also paste images") :
      definition.accept ? t("未加密 PDF · 文件合计最多 100 MB", "Unencrypted PDFs · 100 MB total") :
      definition.multiple ? t("文件合计最多 100 MB", "100 MB total") : t("仅读取前 32 字节", "Only the first 32 bytes are read");
    label.append(note);
    form.prepend(label, queue);
    for (const eventName of ["dragover", "dragleave", "drop"]) {
      label.addEventListener(eventName, event => {
        event.preventDefault();
        label.classList.toggle("dragging", eventName === "dragover");
        if (eventName === "drop") addFiles(Array.from(event.dataTransfer.files));
      });
    }
  }
  if (definition.input === false) input.closest("label").hidden = true;

  if (definition.preview) {
    document.addEventListener("toolbox-theme-change", () => {
      if (!preview.hidden) preview.replaceChildren(definition.preview(output.value));
    });
  }

  function clearOutput() {
    revision++;
    window.offerResult?.();
    resultBlob = undefined;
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
    if (definition.file === "batch") {
      addFiles(Array.from(file.files));
      file.value = "";
      return;
    }
    const selected = file.files[0];
    file.value = "";
    if (!selected) return;
    clearOutput();
    const current = revision;
    try {
      if (definition.file === "binary") {
        loadedFile = selected;
        input.value = "";
        status(message, t("已选文件 {1}", "Selected file: {1}", selected.name));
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
      const values = Object.fromEntries(
        Object.entries(controls).map(([key, control]) => [key, control.value]),
      );
      status(message, t("正在处理…", "Processing…"));
      const result = await definition.run(
        input.value,
        values,
        definition.file === "batch" ? selectedFiles.slice() : loadedFile,
        () => revision === current,
      );
      if (revision !== current) return;
      const data = typeof result === "string" ? { text: result } : result;
      resultBlob = data.blob;
      output.value = data.text ?? "";
      copy.disabled = data.text === undefined;
      save.disabled = copy.disabled && !resultBlob;
      outputName = data.filename || definition.filename || t("结果.txt", "result.txt");
      const rendered = data.preview ?? definition.preview?.(output.value);
      if (rendered) {
        preview.replaceChildren(rendered);
        preview.hidden = false;
      }
      window.offerResult?.(resultBlob || data.text, outputName, data.pages);
      status(message, data.message || t("处理完成。", "Done."));
      window.trackToolEvent?.("tool-convert");
    } catch (error) {
      if (revision === current) status(message, error.message || t("输入无效。", "Invalid input."), true);
    }
  });

  copy.addEventListener("click", async () => {
    try {
      await copyText(output.value);
      status(message, t("已复制结果。", "Result copied."));
    } catch (error) {
      status(message, error.message, true);
    }
  });
  save.addEventListener("click", () => downloadFile(resultBlob || output.value, outputName));
  if (definition.input !== false) {
    const expand = byId("expand-input");
    const editor = byId("input-editor");
    const draft = editor.querySelector("textarea");
    expand.hidden = false;
    expand.addEventListener("click", () => {
      draft.value = input.value;
      editor.showModal();
      draft.focus();
    });
    editor.querySelector("[data-cancel]").addEventListener("click", () => editor.close());
    editor.querySelector("[data-apply]").addEventListener("click", () => {
      if (input.value !== draft.value) {
        input.value = draft.value;
        input.dispatchEvent(new Event("input", { bubbles: true }));
      }
      editor.close();
    });
    editor.addEventListener("close", () => { draft.value = ""; });
  }
  form.hidden = false;
}
