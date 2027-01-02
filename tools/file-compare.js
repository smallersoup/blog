import { t } from "./locale.js";
import { byId, status, downloadFile, readText } from "./common.js";
import { decodeImageFile } from "./image-input.js";

const view = byId("file-compare");
const mode = view.dataset.mode;
const statusLine = byId("files-status");
const panel = byId("file-results");
const fields = [byId("side-left"), byId("side-right")];
const button = byId("files-run");
let revision = 0;

function el(tag, text, className) {
  const item = document.createElement(tag);
  if (text !== undefined) item.textContent = text;
  if (className) item.className = className;
  return item;
}

function table(headers) {
  const result = el("table", undefined, "comparison-table");
  const head = result.createTHead().insertRow();
  for (const title of headers) head.append(el("th", title));
  return [result, result.createTBody()];
}

async function byteEqual(a, b, valid) {
  if (a.size !== b.size) return false;
  const chunk = 1_048_576;
  for (let offset = 0; offset < a.size && valid(); offset += chunk) {
    const buffers = await Promise.all([a, b].map((file) => file.slice(offset, offset + chunk).arrayBuffer()));
    const [x, y] = buffers.map((buffer) => new Uint8Array(buffer));
    if (!x.every((byte, index) => byte === y[index])) return false;
  }
  return true;
}

const folderStates = { left: t("仅左侧", "Left only"), right: t("仅右侧", "Right only"), same: t("相同", "Identical"), different: t("不同", "Different") };
let folder = [];
let folderLimit = 150;
let folderDetailVersion = 0;

async function folderCompare(left, right, valid) {
  const makeMap = (files) => new Map(files.map((file) => [file.webkitRelativePath.split("/").slice(1).join("/"), file]));
  const a = makeMap(left);
  const b = makeMap(right);
  const paths = [...new Set([...a.keys(), ...b.keys()])].sort((x, y) => x.localeCompare(y, undefined, { numeric: true }));
  const rows = [];
  const metadata = byId("folder-method").value === "metadata";
  if (paths.length > 10_000) throw new Error(t("两侧合计最多比较 10000 个不同路径。", "Compare up to 10,000 distinct paths across both folders."));
  for (const [index, name] of paths.entries()) {
    if (!valid()) return;
    const leftFile = a.get(name);
    const rightFile = b.get(name);
    let state;
    if (!leftFile) state = "right";
    else if (!rightFile) state = "left";
    else {
      const same = metadata ? leftFile.size === rightFile.size && leftFile.lastModified === rightFile.lastModified
        : await byteEqual(leftFile, rightFile, valid);
      state = same ? "same" : "different";
    }
    rows.push({ name, state, leftFile, rightFile });
    if ((index + 1) % 70 === 0) {
      status(statusLine, t("正在比较 {1} / {2} 个路径…", "Comparing paths {1} / {2}…", index + 1, paths.length));
      await new Promise((resolve) => setTimeout(resolve));
    }
  }
  if (!valid()) return;
  folder = rows;
  folderLimit = 150;
  showFolder();
  status(statusLine, t("{1} 个路径 · {2} 项差异", "Paths: {1} · Differences: {2}", rows.length, rows.filter((row) => row.state !== "same").length));
}

async function downloadMergedFolder() {
  const marker = revision;
  const prefer = byId("folder-prefer").value;
  const button = byId("folder-zip");
  const totalLimit = 100_000_000;
  try {
    button.disabled = true;
    const selected = folder.map(({ name, leftFile, rightFile }) => {
      if (!leftFile || !rightFile) return [name, leftFile || rightFile];
      const side = prefer === "newest" ? (rightFile.lastModified > leftFile.lastModified ? "right" : "left") : prefer;
      return [name, side === "left" ? leftFile : rightFile];
    });
    const paths = new Set(selected.map(([path]) => path));
    for (const path of paths) {
      const pieces = path.split("/");
      if (pieces.some((piece) => !piece || piece === "." || piece === ".." || piece.includes("\\"))) {
        throw new Error(t("存在无法安全写入压缩包的路径。", "Some paths cannot be stored safely in the ZIP file."));
      }
      if (pieces.some((_, index) => index > 0 && paths.has(pieces.slice(0, index).join("/")))) {
        throw new Error(t("两侧有同名文件和文件夹，整理路径后再合并。", "A file and a folder share a path. Resolve the conflict before merging."));
      }
    }
    const total = selected.reduce((sum, [, file]) => sum + file.size, 0);
    if (total > totalLimit) throw new Error(t("合并后的文件合计最多 100 MB。", "Merged files must total 100 MB or less."));
    status(statusLine, t("正在生成合并目录 ZIP…", "Creating a ZIP of the merged folder…"));
    const archive = Object.create(null);
    for (const [name, file] of selected) {
      if (revision !== marker) return;
      archive[name] = new Uint8Array(await file.arrayBuffer());
    }
    const { zip } = await import("./vendor/zip.mjs");
    const bytes = await new Promise((resolve, reject) => zip(archive, { level: 0 }, (error, result) => {
      if (error) reject(error);
      else resolve(result);
    }));
    if (revision !== marker) return;
    downloadFile(bytes, t("合并目录.zip", "merged-folder.zip"), "application/zip");
    status(statusLine, t("已生成合并目录 ZIP。", "Merged ZIP ready."));
  } catch (error) {
    if (revision === marker) status(statusLine, error.message, true);
  } finally {
    button.disabled = false;
  }
}

function showFolder() {
  const state = byId("folder-state").value;
  const query = byId("folder-filter").value.trim().toLowerCase();
  const visible = folder.filter((row) => row.name.toLowerCase().includes(query) &&
    (state === "all" || (state === "changed" ? row.state !== "same" : row.state === state)));
  const [grid, body] = table([t("相对路径", "Relative path"), t("状态", "Status"), t("左侧字节", "Left bytes"), t("右侧字节", "Right bytes"), t("查看", "View")]);
  for (const row of visible.slice(0, folderLimit)) {
    const entry = body.insertRow();
    entry.append(el("td", row.name), el("td", folderStates[row.state]),
      el("td", row.leftFile?.size ?? "—"), el("td", row.rightFile?.size ?? "—"));
    const cell = entry.insertCell();
    if (row.leftFile && row.rightFile && row.state === "different") {
      const details = el("button", t("查看差异", "View changes"), "button outline");
      details.type = "button";
      details.onclick = () => showFolderText(row);
      cell.append(details);
    }
  }
  byId("folder-table").replaceChildren(visible.length ? grid : el("p", t("没有符合条件的文件。", "No files match these filters."), "hint"));
  const more = byId("folder-more");
  more.hidden = visible.length <= folderLimit;
  more.textContent = t("显示更多（已显示 {1} / {2}）", "Show more ({1} of {2} visible)", Math.min(visible.length, folderLimit), visible.length);
}

async function showFolderText({ name, leftFile, rightFile }) {
  const detail = byId("folder-detail");
  const id = ++folderDetailVersion;
  const marker = revision;
  const active = () => revision === marker && folderDetailVersion === id;
  detail.hidden = false;
  detail.replaceChildren(el("h3", name), el("p", t("正在读取文件…", "Reading file…"), "hint"));
  try {
    const [left, right] = await Promise.all([readText(leftFile, "auto"), readText(rightFile, "auto")]);
    const { twoWay } = await import("./diff-engine.js");
    const blocks = await twoWay(left, right, { kind: "text" });
    if (!active()) return;
    const text = blocks.filter((block) => block.different).map((block) => {
      const change = (side, prefix) => block[side].map((row) => prefix + row.number + " " + row.line.trimEnd()).join("\n");
      return [change("left", "−"), change("right", "+")].filter(Boolean).join("\n");
    }).join("\n\n");
    const preview = el("pre", text.slice(0, 50_000) || t("文本内容相同。", "The text is identical."), "binary-summary");
    const save = el("button", t("下载差异文本", "Download text diff"), "button outline");
    save.type = "button";
    save.onclick = () => downloadFile(text, t("目录文件差异.txt", "file-diff.txt"));
    detail.replaceChildren(el("h3", name), preview, save);
  } catch (error) {
    if (!active()) return;
    const left = el("button", t("下载左侧文件", "Download left file"), "button outline");
    const right = el("button", t("下载右侧文件", "Download right file"), "button outline");
    left.onclick = () => downloadFile(leftFile, leftFile.name);
    right.onclick = () => downloadFile(rightFile, rightFile.name);
    detail.replaceChildren(el("h3", name), el("p", error.message, "hint"), left, right);
  }
}

const pageSize = 128;
let bytes = [];
let offset = 0;
let differences = [];
let binarySummary = "";
let totalBytes = 0;
let activeByte = -1;

async function binaryCompare(left, right, valid) {
  if (left.size + right.size > 80_000_000) throw new Error(t("两个二进制文件合计最多 80 MB。", "The two files must total 80 MB or less."));
  const buffers = await Promise.all([left.arrayBuffer(), right.arrayBuffer()]);
  if (!valid()) return;
  bytes = buffers.map((buffer) => new Uint8Array(buffer));
  totalBytes = Math.max(left.size, right.size);
  offset = 0;
  activeByte = -1;
  differences = [];
  let count = 0;
  let ranges = 0;
  let start = -1;
  for (let i = 0; i <= totalBytes; i++) {
    if (i < totalBytes && bytes[0][i] !== bytes[1][i]) {
      if (start < 0) start = i;
      count++;
    } else if (start >= 0) {
      if (differences.length < 10000) differences.push([start, i - 1]);
      ranges++;
      start = -1;
    }
  }
  binarySummary = t("{1} / {2} 字节 · {3} 个不同字节 · {4} 个差异区段", "{1} / {2} bytes · Changed bytes: {3} · Changed ranges: {4}", left.size, right.size, count, ranges);
  showBinary();
  status(statusLine, binarySummary);
}

const hex = (value, width = 2) => value.toString(16).toUpperCase().padStart(width, "0");

function showBinary() {
  const [grid, body] = table([t("偏移", "Offset"), t("左侧 HEX", "Left hex"), t("左侧 ASCII", "Left ASCII"), t("右侧 HEX", "Right hex"), t("右侧 ASCII", "Right ASCII")]);
  for (let start = offset; start < Math.min(totalBytes, offset + pageSize); start += 16) {
    const row = body.insertRow();
    row.append(el("td", hex(start, 8)));
    for (const side of [0, 1]) {
      const values = row.insertCell();
      const text = row.insertCell();
      for (let i = start; i < start + 16 && i < totalBytes; i++) {
        const byte = bytes[side][i];
        const tag = bytes[0][i] === bytes[1][i] ? "span" : "mark";
        values.append(el(tag, byte === undefined ? "–– " : hex(byte) + " ", i === activeByte ? "active-byte" : ""));
        text.append(el(tag, byte === undefined ? " " : byte >= 32 && byte <= 126 ? String.fromCharCode(byte) : "."));
      }
    }
  }
  byId("binary-offset").value = hex(offset, 1);
  byId("binary-prev").disabled = offset === 0;
  byId("binary-next").disabled = offset + pageSize >= totalBytes;
  byId("binary-table").replaceChildren(grid);
}

let images = [];
let diffCanvas;

async function compareImages(left, right, valid) {
  const targets = await Promise.allSettled([decodeImageFile(left), decodeImageFile(right)]);
  const next = targets.filter((result) => result.status === "fulfilled").map((result) => result.value);
  try {
    if (!valid()) return;
    const error = targets.find((result) => result.status === "rejected");
    if (error) throw error.reason;
    const width = Math.max(...next.map(({ image }) => image.naturalWidth));
    const height = Math.max(...next.map(({ image }) => image.naturalHeight));
    if (width * height > 16_000_000 || width > 8192 || height > 8192) {
      throw new Error(t("对比区域最多 1600 万像素，单边最多 8192 像素。", "Limit the comparison area to 16 megapixels and 8,192 pixels per side."));
    }
    const [a, b] = next.map(({ image }) => {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error(t("浏览器无法创建图片对比区。", "The browser could not create the image comparison canvas."));
      ctx.drawImage(image, 0, 0);
      const pixels = ctx.getImageData(0, 0, width, height);
      canvas.width = canvas.height = 0;
      return pixels;
    });
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    const pixels = context.createImageData(width, height);
    let count = 0;
    const [aWidth, bWidth] = next.map(({ image }) => image.naturalWidth);
    const [aHeight, bHeight] = next.map(({ image }) => image.naturalHeight);
    for (let i = 0; i < a.data.length; i += 4) {
      const x = i / 4 % width;
      const y = Math.floor(i / 4 / width);
      const present = (x < aWidth && y < aHeight) === (x < bWidth && y < bHeight);
      const equal = present && a.data[i] === b.data[i] && a.data[i + 1] === b.data[i + 1]
        && a.data[i + 2] === b.data[i + 2] && a.data[i + 3] === b.data[i + 3];
      if (!equal) {
        count++;
        pixels.data[i] = 228;
        pixels.data[i + 1] = 53;
        pixels.data[i + 2] = 82;
        pixels.data[i + 3] = 255;
      }
    }
    context.putImageData(pixels, 0, 0);
    for (const previous of images) URL.revokeObjectURL(previous.url);
    images = next.slice();
    diffCanvas = canvas;
    for (const [index, side] of ["left", "right"].entries()) {
      const { image, url } = images[index];
      byId("image-" + side).src = url;
      byId(`image-${side}-meta`).textContent = `${[left, right][index].name} · ${image.naturalWidth} × ${image.naturalHeight}`;
    }
    showImages();
    status(statusLine, t("{1} 个不同像素 · {2}% · 从左上角对齐", "Changed pixels: {1} · {2}% · Aligned at the top left", count, (100 * count / (width * height)).toFixed(2)));
  } finally {
    for (const target of next) if (!images.includes(target)) URL.revokeObjectURL(target.url);
  }
}

function showImages() {
  const showing = byId("image-view").value;
  byId("image-pair").hidden = showing !== "split";
  byId("image-pixels").hidden = showing === "split";
  byId("image-blend-label").hidden = showing !== "overlay";
  if (showing === "split") return;
  const canvas = byId("image-comparison");
  canvas.width = diffCanvas.width;
  canvas.height = diffCanvas.height;
  const ctx = canvas.getContext("2d");
  if (showing === "difference") ctx.drawImage(diffCanvas, 0, 0);
  else {
    ctx.drawImage(images[0].image, 0, 0);
    ctx.globalAlpha = Number(byId("image-blend").value) / 100;
    ctx.drawImage(images[1].image, 0, 0);
  }
}

function reset() {
  revision++;
  button.disabled = false;
  panel.hidden = true;
  status(statusLine);
}

for (const field of fields) field.addEventListener("change", reset);
if (mode === "folder-diff") {
  byId("folder-method").addEventListener("change", reset);
  for (const id of ["folder-state", "folder-filter"]) byId(id).addEventListener("input", () => {
    folderLimit = 150;
    if (!panel.hidden) showFolder();
  });
  byId("folder-zip").onclick = downloadMergedFolder;
  byId("folder-more").onclick = () => { folderLimit += 150; showFolder(); };
  byId("folder-download").onclick = () => downloadFile(JSON.stringify(folder.map(({ name, state, leftFile, rightFile }) => ({
    path: name, status: folderStates[state], leftBytes: leftFile?.size ?? null, rightBytes: rightFile?.size ?? null,
  })), null, 2), t("目录对比.json", "folder-diff.json"), "application/json");
} else if (mode === "binary-diff") {
  function jump(next, target = -1) {
    activeByte = target;
    offset = Math.min(Math.max(0, next), Math.max(0, Math.floor((totalBytes - 1) / 16) * 16));
    showBinary();
  }
  byId("binary-prev").onclick = () => jump(offset - pageSize);
  byId("binary-next").onclick = () => jump(offset + pageSize);
  byId("binary-jump").onclick = () => {
    const value = byId("binary-offset").value.trim();
    if (!/^(?:0x)?[\da-f]+$/i.test(value)) status(statusLine, t("请输入十六进制偏移。", "Enter a hexadecimal offset."), true);
    else jump(Math.floor(parseInt(value, 16) / 16) * 16);
  };
  byId("binary-next-diff").onclick = () => {
    let next = Math.max(offset, activeByte + 1);
    while (next < totalBytes && bytes[0][next] === bytes[1][next]) next++;
    if (next < totalBytes) {
      jump(next < offset + pageSize ? offset : Math.floor(next / 16) * 16, next);
      status(statusLine, t("{1} · 当前偏移 0x{2}", "{1} · Current offset 0x{2}", binarySummary, hex(next, 8)));
    } else status(statusLine, t("后续位置没有差异。", "No more differences after this position."));
  };
  byId("binary-save").onclick = () => downloadFile(
    [binarySummary, ...differences.map(([start, end]) => `0x${hex(start, 8)}–0x${hex(end, 8)}`),
      ...(differences.length === 10000 ? [t("报告最多列出前 10000 个差异区段。", "The report lists up to 10,000 changed ranges.")] : [])].join("\n"), t("二进制差异.txt", "binary-diff.txt"));
} else {
  byId("image-view").onchange = showImages;
  byId("image-blend").oninput = showImages;
  byId("image-diff-save").onclick = () => diffCanvas.toBlob((blob) => downloadFile(blob, t("像素差异.png", "pixel-diff.png")));
}

button.addEventListener("click", async () => {
  reset();
  const selections = fields.map((field) => Array.from(field.files));
  if (!selections.every((selection) => selection.length)) {
    status(statusLine, t("请先选择左侧和右侧。", "Choose both inputs first."), true);
    return;
  }
  const current = revision;
  const valid = () => current === revision;
  button.disabled = true;
  status(statusLine, t("正在对比…", "Comparing…"));
  try {
    await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
    if (!valid()) return;
    if (mode === "folder-diff") {
      byId("folder-detail").hidden = true;
      await folderCompare(...selections, valid);
    } else {
      const [left, right] = selections.map((selection) => selection[0]);
      if (mode === "binary-diff") await binaryCompare(left, right, valid);
      else await compareImages(left, right, valid);
    }
    if (valid()) panel.hidden = false;
  } catch (error) {
    if (valid()) status(statusLine, error.message, true);
  } finally {
    if (valid()) button.disabled = false;
  }
});
view.hidden = false;
