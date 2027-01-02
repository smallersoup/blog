import { t } from "./locale.js";
// Exports use a fixed foreground independent of the editor theme and preview zoom.
function prepare(svg) {
  const node = svg.cloneNode(true);
  const { x, y, width, height } = node.viewBox.baseVal;
  if (!(width > 0 && height > 0)) throw new Error(t("当前公式没有可导出的尺寸。", "The formula has no dimensions to export."));
  const pxHeight = parseFloat(node.getAttribute("height")) * 12;
  const scale = pxHeight / height;
  const pad = 7 / scale;
  const w = Math.ceil(width * scale) + 14;
  const h = Math.ceil(pxHeight) + 14;
  node.setAttribute("viewBox", [x - pad, y - pad, width + 2 * pad, height + 2 * pad].join(" "));
  node.setAttribute("width", w);
  node.setAttribute("height", h);
  node.removeAttribute("style");
  node.setAttribute("color", "#111");
  return { w, h, data: new XMLSerializer().serializeToString(node) };
}

export async function exportFormula(svg, format) {
  const { w, h, data } = prepare(svg);
  const blob = new Blob([data], { type: "image/svg+xml;charset=utf-8" });
  if (format === "svg") return blob;
  if (w * h > 2500000 || Math.max(w, h) > 5000) throw new Error(t("公式过大，请改用 SVG 导出。", "The formula is too large. Export it as SVG."));
  const image = new Image();
  const url = URL.createObjectURL(blob);
  try {
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = w * 3;
    canvas.height = h * 3;
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    const png = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
    if (!png) throw new Error(t("PNG 生成失败，请改用 SVG。", "Could not create a PNG. Try SVG."));
    if (format === "png") return png;
    const { PDFDocument } = await import("./vendor/pdf.mjs");
    const documentPDF = await PDFDocument.create();
    const page = documentPDF.addPage([w + 24, h + 24]);
    const img = await documentPDF.embedPng(await png.arrayBuffer());
    page.drawImage(img, { x: 12, y: 12, width: w, height: h });
    return new Blob([await documentPDF.save()], { type: "application/pdf" });
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Rasterize the compiler's PDF locally, without embedded viewers or executable PDF actions.
export async function openPDF(bytes) {
  const { GlobalWorkerOptions, getDocument } = await import("./vendor/pdf.min.mjs");
  GlobalWorkerOptions.workerSrc = new URL("./vendor/pdf.worker.min.mjs", import.meta.url).href;
  const task = getDocument({ data: bytes.slice(), isEvalSupported: false, useWasm: false });
  try {
    const pdf = await task.promise;
    return {
      count: pdf.numPages,
      close: () => task.destroy(),
      async draw(index) {
        const page = await pdf.getPage(index);
        const size = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: Math.min(3, 2400 / Math.max(size.width, size.height)) });
        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        await page.render({ canvas, viewport }).promise;
        return canvas;
      },
    };
  } catch (error) {
    await task.destroy();
    throw error;
  }
}
