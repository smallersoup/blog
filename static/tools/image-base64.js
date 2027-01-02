import { t } from "./locale.js";
import { bindImageInput, decodeImageFile, extensions } from "./image-input.js";
import { byId, status, copyText, bytesToBase64, base64ToBytes } from "./common.js";

const view = byId("image-codec");
const message = byId("image-codec-status");
const preview = byId("codec-preview");
const text = byId("image-base64");
const bare = byId("bare-base64");
const qrText = byId("qr-text");
const download = byId("save-image");
let current;
let revision = 0;

async function showImage(file, encode = false) {
  const request = ++revision;
  let candidate;
  if (qrText) qrText.value = "";
  status(message, t("正在读取图片…", "Reading image…"));
  try {
    candidate = await decodeImageFile(file);
    const { naturalWidth: width, naturalHeight: height } = candidate.image;
    if (width * height > 24_000_000) throw new Error(t("图片最多 2400 万像素。", "Use an image up to 24 megapixels."));
    if (text && encode) candidate.base64 = bytesToBase64(new Uint8Array(await candidate.blob.arrayBuffer()));
    let qr;
    if (qrText) {
      const { jsQR } = await import("./vendor/qr-read.mjs");
      const scale = Math.min(1, 1600 / Math.max(width, height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      const context = canvas.getContext("2d");
      context.drawImage(candidate.image, 0, 0, canvas.width, canvas.height);
      qr = jsQR(context.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
    }
    if (request !== revision) return;
    if (current) URL.revokeObjectURL(current.url);
    current = candidate;
    preview.src = current.url;
    candidate = undefined;
    byId("codec-stage").hidden = false;
    if (text) {
      if (encode) updateBase64();
      download.href = current.url;
      download.download = t("图片.{1}", "image.{1}", extensions[current.type]);
      download.hidden = false;
      window.trackToolEvent?.("tool-convert");
    } else if (qrText) {
      qrText.value = qr?.data ?? "";
    } else {
      byId("image-color").value = t("点击预览图片取色", "Click the preview to pick a color.");
    }
    const size = `${width} × ${height} px · ${extensions[current.type].toUpperCase()}`;
    status(message, qrText ? (qr ? t("已识别二维码。", "QR code decoded.") : t("未找到二维码，请试试更清晰的截图。", "No QR code found. Try a sharper screenshot.")) : size, Boolean(qrText && !qr));
  } catch (error) {
    if (request === revision) status(message, error.message, true);
  } finally {
    if (candidate) URL.revokeObjectURL(candidate.url);
  }
}

function updateBase64() {
  if (!current?.base64) return;
  text.value = bare.checked ? current.base64 : `data:${current.type};base64,${current.base64}`;
}

bindImageInput((file) => showImage(file, true), (error) => status(message, error, true));

function copy(value) {
  copyText(value).then(() => status(message, t("已复制。", "Copied.")), (error) => status(message, error.message, true));
}

if (text) {
  function clearImage() {
    revision++;
    if (current) URL.revokeObjectURL(current.url);
    current = undefined;
    download.hidden = true;
    download.removeAttribute("href");
    preview.removeAttribute("src");
    byId("codec-stage").hidden = true;
    status(message);
  }
  text.addEventListener("input", clearImage);
  bare.addEventListener("change", updateBase64);
  byId("copy-base64").addEventListener("click", () => copy(text.value));
  byId("decode-image").addEventListener("click", () => {
    clearImage();
    try {
      const value = text.value.trim();
      if (value.length > 43_000_000) throw new Error(t("图片超过 30 MB。", "The image exceeds 30 MB."));
      const match = /^data:image\/(png|jpe?g|webp);base64,([\s\S]+)$/i.exec(value);
      if (value.startsWith("data:") && !match) throw new Error(t("请输入 JPG、PNG 或 WebP 的 Base64 Data URL。", "Enter a Base64 data URL for a JPG, PNG or WebP image."));
      const bytes = base64ToBytes(match ? match[2] : value);
      if (!bytes.length) throw new Error(t("请输入图片 Base64。", "Enter Base64 image data."));
      showImage(new File([bytes], "image"));
    } catch (error) {
      status(message, error instanceof DOMException ? t("Base64 内容无效。", "Invalid Base64 data.") : error.message, true);
    }
  });
} else if (qrText) {
  byId("qr-copy").addEventListener("click", () => copy(qrText.value));
} else {
  let hex = "";
  const output = byId("image-color");
  function setColor(value, rgba = "") {
    hex = value;
    output.value = [hex, rgba].filter(Boolean).join(" · ");
    output.style.borderInlineStart = `1rem solid ${hex}`;
    status(message);
  }
  preview.addEventListener("click", (event) => {
    const bounds = preview.getBoundingClientRect();
    const x = Math.floor((event.clientX - bounds.left) * current.image.naturalWidth / bounds.width);
    const y = Math.floor((event.clientY - bounds.top) * current.image.naturalHeight / bounds.height);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(current.image, x, y, 1, 1, 0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    setColor("#" + [r, g, b].map((byte) => byte.toString(16).padStart(2, "0")).join(""), `rgba(${r}, ${g}, ${b}, ${+(a / 255).toFixed(3)})`);
  });
  byId("copy-color").addEventListener("click", () => copy(hex));
  byId("native-color").hidden = !window.EyeDropper;
  byId("native-color").addEventListener("click", async () => {
    try {
      setColor((await new EyeDropper().open()).sRGBHex);
    } catch (error) {
      if (error.name !== "AbortError") status(message, t("当前浏览器无法使用屏幕取色。", "This browser cannot pick colors from the screen."), true);
    }
  });
}

view.hidden = false;
