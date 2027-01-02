import { t } from "./locale.js";
export const byId = (id) => document.getElementById(id);

export function status(element, message = "", error = false) {
  element.textContent = message;
  element.hidden = !message;
  element.toggleAttribute("data-error", error);
}

export async function copyText(value) {
  if (!value) throw new Error(t("暂无内容可复制。", "There is nothing to copy."));
  try {
    await navigator.clipboard.writeText(value);
    window.trackToolEvent?.("tool-copy");
  } catch {
    throw new Error(t("浏览器未授权读取或写入剪贴板，请手动复制内容。", "Clipboard access is unavailable. Select the text and copy it manually."));
  }
}

export function downloadFile(content, name, type = "text/plain;charset=utf-8") {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  window.trackToolEvent?.("tool-download");
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function bytesToBase64(bytes) {
  if (bytes.toBase64) return bytes.toBase64();
  const parts = [];
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    parts.push(String.fromCharCode(...bytes.subarray(offset, offset + 8192)));
  }
  return btoa(parts.join(""));
}

export function base64ToBytes(input) {
  const normalized = input.replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(normalized), (character) => character.charCodeAt(0));
}

export async function readText(file, encoding = "utf-8") {
  if (file.size > 5_000_000) throw new Error(t("单个文本文件最多 5 MB。", "Each text file must be 5 MB or smaller."));
  const bytes = new Uint8Array(await file.arrayBuffer());
  let charset = encoding;
  if (encoding === "auto") {
    if (bytes[0] === 255 && bytes[1] === 254) charset = "utf-16le";
    else if (bytes[0] === 254 && bytes[1] === 255) charset = "utf-16be";
    else charset = "utf-8";
  }
  try {
    const text = new TextDecoder(charset, { fatal: true }).decode(bytes);
    if (text.includes("\0")) throw new Error("binary");
    return text;
  } catch {
    throw new Error(t("无法按所选编码读取文本，请切换字符编码。二进制文件可使用二进制对比。", "Could not read this file with the selected encoding. Try another encoding or use the binary comparison tool."));
  }
}
