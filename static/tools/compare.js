import { t } from "./locale.js";
import { byId, status, readText, copyText, downloadFile } from "./common.js";
import { inlineChanges } from "./diff-engine.js";

const workspace = byId("compare-workspace");
const isMerge = workspace.dataset.mode === "merge";
const panel = byId("compare-result");
const container = byId("compare-diffs");
const message = byId("compare-status");
const merged = byId("merged-content");
const kind = byId("compare-kind");
const sides = isMerge ? ["left", "base", "right"] : ["left", "right"];
const fields = Object.fromEntries(sides.map((side) => [side, byId("compare-" + side)]));
const files = {};
const loads = {};
let revision = 0;
let blocks = [];
let selections = new Map();
let current = -1;
let editingMerge = false;
let worker;
let taskTimeout;

function invalidate() {
  revision++;
  if (worker) {
    worker.terminate();
    worker = undefined;
    clearTimeout(taskTimeout);
  }
  panel.hidden = true;
  status(message);
}

function runWorker(data, onResult) {
  if (worker) worker.terminate();
  clearTimeout(taskTimeout);
  worker = new Worker(new URL("./diff-worker.js", import.meta.url), { type: "module", name: document.documentElement.lang });
  const task = worker;
  function finish() {
    if (worker !== task) return false;
    task.terminate();
    worker = undefined;
    clearTimeout(taskTimeout);
    return true;
  }
  taskTimeout = setTimeout(() => {
    if (finish()) status(message, t("处理超时，请减少输入范围后重试。", "Comparison timed out. Try a smaller selection."), true);
  }, 8000);
  task.onmessage = ({ data: { result, error } }) => {
    if (!finish()) return;
    if (error) status(message, error, true);
    else onResult(result);
  };
  task.onerror = () => {
    if (finish()) status(message, t("无法启动对比，请刷新页面后重试。", "Could not start the comparison. Reload the page and try again."), true);
  };
  task.postMessage(data);
}

async function load(side, file) {
  invalidate();
  const token = loads[side] = Symbol();
  status(message, t("正在读取文件…", "Reading file…"));
  try {
    const text = await readText(file, byId("compare-charset").value);
    if (loads[side] !== token) return;
    fields[side].value = text;
    files[side] = file;
    byId("name-" + side).textContent = file.name;
    status(message, t("已读取 ", "Loaded ") + file.name);
  } catch (error) {
    if (loads[side] === token) status(message, error.message, true);
  } finally {
    if (loads[side] === token) delete loads[side];
  }
}

for (const side of sides) {
  const input = byId("file-" + side);
  input.addEventListener("change", () => {
    if (input.files[0]) load(side, input.files[0]);
    input.value = "";
  });
  fields[side].addEventListener("input", () => {
    delete files[side];
    delete loads[side];
    byId("name-" + side).textContent = "";
    invalidate();
  });
  const area = fields[side].closest(".compare-input");
  area.addEventListener("dragover", (event) => {
    if (Array.from(event.dataTransfer.types).includes("Files")) event.preventDefault();
  });
  area.addEventListener("drop", (event) => {
    if (!event.dataTransfer.files.length) return;
    event.preventDefault();
    load(side, event.dataTransfer.files[0]);
  });
}

byId("compare-charset").addEventListener("change", async () => {
  invalidate();
  const selected = Object.entries(files);
  if (!selected.length) return;
  const currentRevision = revision;
  try {
    const charset = byId("compare-charset").value;
    const values = await Promise.all(selected.map(async ([side, file]) => [side, await readText(file, charset)]));
    if (revision !== currentRevision) return;
    for (const [side, text] of values) fields[side].value = text;
    status(message, t("已按所选编码重新读取文件。", "Files reloaded with the selected encoding."));
  } catch (error) {
    if (revision === currentRevision) status(message, error.message, true);
  }
});

byId("compare-swap").addEventListener("click", () => {
  if (Object.keys(loads).length) {
    status(message, t("请等待文件读取完成。", "Wait for the files to finish loading."));
    return;
  }
  [fields.left.value, fields.right.value] = [fields.right.value, fields.left.value];
  const left = files.left;
  files.left = files.right;
  files.right = left;
  for (const side of ["left", "right"]) byId("name-" + side).textContent = files[side]?.name || "";
  invalidate();
});

function snapshot() {
  return {
    left: fields.left.value,
    right: fields.right.value,
    base: fields.base?.value,
    names: [files.left?.name || t("左侧.txt", "left.txt"), files.right?.name || t("右侧.txt", "right.txt")],
  };
}

byId("compare-run").addEventListener("click", () => {
  if (Object.keys(loads).length) {
    status(message, t("请等待文件读取完成。", "Wait for the files to finish loading."));
    return;
  }
  invalidate();
  status(message, t("正在对比…", "Comparing…"));
  const settings = !isMerge ? {
    kind: kind.value,
    ignoreCase: byId("compare-case").checked,
    space: byId("compare-space").checked,
    empty: byId("compare-empty").checked,
  } : undefined;
  runWorker({ kind: isMerge ? "merge" : "diff", ...snapshot(), settings }, (result) => {
    blocks = result;
    selections = new Map();
    current = -1;
    editingMerge = false;
    merged.readOnly = Boolean(!isMerge && kind.value !== "text");
    merged.closest(".field").hidden = merged.readOnly;
    byId("compare-copy").hidden = merged.readOnly;
    byId("compare-save").hidden = merged.readOnly;
    panel.hidden = false;
    render();
    rebuildMerged();
    status(message, isMerge ? t("合并完成，可以检查冲突和结果。", "Merge complete. Review the conflicts and the merged text.") : t("对比完成。", "Comparison complete."));
  });
});

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function cell(row, tone, pieces, side) {
  const box = element("div", "diff-cell " + tone);
  box.append(element("span", "diff-number", row ? String(row.number) : ""));
  if (!row) return box;
  const code = element("code", "diff-code");
  if (pieces) {
    for (const chunk of pieces) {
      if (side === "left" && chunk.added || side === "right" && chunk.removed) continue;
      code.append(element(chunk.added || chunk.removed ? "mark" : "span", "", chunk.value.replace(/\n$/, "")));
    }
  } else {
    code.textContent = row.line.replace(/\n$/, "");
  }
  if (!row.line.endsWith("\n")) code.append(element("span", "diff-eof", " ⟂"));
  box.append(code);
  return box;
}

function pickButtons(card, index, includeBase, leftName = t("左侧", "left"), rightName = t("右侧", "right")) {
  const actions = element("div", "actions block-actions");
  const labels = [["left", leftName], ["right", rightName]];
  if (includeBase) labels.push(["common", t("共同原稿", "base")]);
  labels.push(["both", t("两侧", "both")]);
  for (const [side, description] of labels) {
    const button = element("button", "button outline", t("采用", "Use ") + description);
    button.type = "button";
    button.setAttribute("aria-pressed", String((selections.get(index) || (isMerge ? "" : "left")) === side));
    button.addEventListener("click", () => {
      if (editingMerge) {
        status(message, t("合并结果已有手工修改，请先保存结果。重新对比后可继续逐块选择。", "You edited the merged text. Save your changes and compare again to choose individual blocks."), true);
        return;
      }
      selections.set(index, side);
      for (const item of actions.querySelectorAll("button")) item.setAttribute("aria-pressed", String(item === button));
      rebuildMerged();
    });
    actions.append(button);
  }
  card.append(actions);
}

function rowRange(container, block, start, end, unified) {
  for (let i = start; i < end; i++) {
    const left = block.left[i];
    const right = block.right[i];
    const row = element("div", "diff-row");
    const pieces = block.different && left && right ? inlineChanges(left.line, right.line) : null;
    if (unified) {
      if (left && block.different) row.append(cell(left, "removed", pieces, "left"));
      if (right) row.append(cell(right, block.different ? "added" : "", pieces, "right"));
    } else {
      row.append(cell(left, block.different ? "removed" : "", pieces, "left"),
        cell(right, block.different ? "added" : "", pieces, "right"));
    }
    container.append(row);
  }
}

function showTextBlock(card, block, unified) {
  const count = Math.max(block.left.length, block.right.length);
  const rows = element("div", "diff-rows" + (unified ? " unified" : ""));
  if (count > 70) {
    rowRange(rows, block, 0, 35, unified);
    const more = element("button", "button outline", t("展开其余 {1} 行", "Show {1} more lines", count - 70));
    more.type = "button";
    const rest = element("div", "");
    more.addEventListener("click", () => {
      rowRange(rest, block, 35, count - 35, unified);
      more.remove();
    }, { once: true });
    rows.append(more, rest);
    rowRange(rows, block, count - 35, count, unified);
  } else {
    rowRange(rows, block, 0, count, unified);
  }
  card.append(rows);
}

function render() {
  container.replaceChildren();
  let differenceNumber = 0;
  const only = byId("compare-only")?.checked;
  const unified = byId("compare-view")?.value === "unified";
  let displayed = 0;
  blocks.forEach((block, index) => {
    if (block.context === false || (isMerge ? !block.conflict : only && !block.different)) return;
    if (displayed >= 500) return;
    displayed++;
    const difference = isMerge || block.different;
    const card = element("section", "diff-block");
    if (difference) {
      differenceNumber++;
      card.dataset.difference = String(differenceNumber);
      card.tabIndex = -1;
    }
    const position = isMerge ? t("冲突 {1} · 原稿第 {2} 行", "Conflict {1} · Base line {2}", differenceNumber, block.line)
      : block.different ? t("差异 {1} · 左 {2} / 右 {3}", "Change {1} · Left {2} / Right {3}", differenceNumber, block.leftNumber, block.rightNumber) : t("相同 · 左 {1} / 右 {2}", "Unchanged · Left {1} / Right {2}", block.leftNumber, block.rightNumber);
    card.append(element("h3", "diff-title", position));
    if (isMerge) {
      const versions = element("div", "compare-inputs three");
      for (const [key, title] of [["left", t("左侧版本", "Left version")], ["common", t("共同原稿", "base")], ["right", t("右侧版本", "Right version")]]) {
        const section = element("div", "conflict-version");
        section.append(element("strong", "", title), element("pre", "", block[key] || t("（空）", "(empty)")));
        versions.append(section);
      }
      card.append(versions);
      pickButtons(card, index, true);
    } else {
      showTextBlock(card, block, unified);
      if (block.different && !merged.readOnly) pickButtons(card, index, false);
    }
    container.append(card);
  });
  const total = blocks.filter((block) => isMerge ? block.conflict : block.different).length;
  if (!differenceNumber) container.append(element("p", "hint", isMerge ? t("无冲突。", "No conflicts.") : t("没有差异。", "No differences.")));
  if (blocks.filter((block) => block.context !== false && (isMerge ? block.conflict : !only || block.different)).length > displayed) {
    container.append(element("p", "notice", t("已显示前 500 个区块。下载结果可保留全文。", "Showing the first 500 blocks. Download the result to keep the full text.")));
  }
  byId("compare-counter").value = t("{1} 处{2}", "{2}: {1}", total, isMerge ? t("冲突", "Conflicts") : t("差异", "Differences"));
  byId("compare-prev").disabled = byId("compare-next").disabled = !differenceNumber;
}

function rebuildMerged() {
  if (merged.readOnly) return;
  const parts = blocks.map((block, index) => {
    const side = selections.get(index);
    if (!isMerge) {
      const left = block.left.map((line) => line.raw).join("");
      if (!block.different) return left + (block.trailing || "");
      const right = block.right.map((line) => line.raw).join("");
      return side === "both" ? left + right : side === "right" ? right : left;
    }
    if (!block.conflict) return block.text;
    if (side === "both") return block.left + block.right;
    if (side) return block[side];
    const terminated = (text) => text && !text.endsWith("\n") ? text + "\n" : text;
    return t("<<<<<<< 左侧\n", "<<<<<<< Left\n") + terminated(block.left) + t("||||||| 共同原稿\n", "||||||| Base\n") + terminated(block.common)
      + "=======\n" + terminated(block.right) + t(">>>>>>> 右侧\n", ">>>>>>> Right\n");
  });
  merged.value = parts.join("");
}

function navigate(delta) {
  const changes = [...container.querySelectorAll("[data-difference]")];
  if (!changes.length) return;
  current = current < 0 ? (delta > 0 ? 0 : changes.length - 1) : (current + delta + changes.length) % changes.length;
  changes[current].scrollIntoView({ block: "nearest" });
  changes[current].focus({ preventScroll: true });
  byId("compare-counter").value = `${current + 1} / ${changes.length}`;
}

if (!isMerge) {
  for (const id of ["compare-kind", "compare-case", "compare-space", "compare-empty"]) byId(id).addEventListener("change", invalidate);
  for (const id of ["compare-view", "compare-only"]) byId(id).addEventListener("change", () => {
    current = -1;
    render();
  });
  byId("compare-patch").addEventListener("click", () => {
    runWorker({ kind: "patch", ...snapshot() }, (result) => downloadFile(result, t("文本差异.patch", "changes.patch")));
  });
}

byId("compare-prev").addEventListener("click", () => navigate(-1));
byId("compare-next").addEventListener("click", () => navigate(1));
merged.addEventListener("input", () => { editingMerge = true; });
byId("compare-copy").addEventListener("click", async () => {
  try {
    await copyText(merged.value);
    status(message, t("已复制合并结果。", "Merged text copied."));
  } catch (error) {
    status(message, error.message, true);
  }
});
byId("compare-save").addEventListener("click", () => downloadFile(merged.value, t("合并结果.txt", "merged.txt")));
workspace.hidden = false;
