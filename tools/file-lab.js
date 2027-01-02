import { t } from "./locale.js";
import { decodeImageFile } from "./image-input.js";
const images = "image/jpeg,image/png,image/webp";
const pdf = "application/pdf,.pdf";
const number = (key, title, value) => [key, title, "number", value];
const color = (title, value) => ["color", title, "color", value];
function requireValue(ok, message) {
  if (!ok) throw Error(message);
}
function limit(n, max, min = 1) {
  requireValue(
    n !== "" && Number.isInteger(+n) && +n >= min && +n <= max,
    t("请输入 {1} 至 {2} 的整数。", "Enter an integer between {1} and {2}.", min, max),
  );
  return +n;
}
function filesTool(accept, multiple, fields, process, input = false) {
  return {
    file: "batch",
    accept,
    multiple,
    fields,
    input,
    async run(text, opts, files) {
      requireValue(files.length, t("请先选择文件。", "Choose a file first."));
      if (process !== magic)
        requireValue(files.reduce((n, f) => n + f.size, 0) <= 100000000, t("文件合计最多 100 MB。", "Files must total 100 MB or less."));
      return process(files, opts, text.trim());
    },
  };
}
async function archive(entries, text) {
  const { zip } = await import("./vendor/zip.mjs");
  const data = await new Promise((resolve, reject) =>
    zip(entries, { level: 0 }, (err, bytes) => (err ? reject(err) : resolve(bytes))),
  );
  return { text, filename: t("结果.zip", "result.zip"), blob: new Blob([data], { type: "application/zip" }) };
}
async function magic([file]) {
  const bytes = new Uint8Array(await file.slice(0, 32).arrayBuffer());
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
  const types = {
    "89504E470D0A1A0A": "PNG",
    FFD8FF: "JPEG",
    47494638: "GIF",
    25504446: "PDF",
    "504B0304": "ZIP / Office",
    "1F8B": "GZIP",
    "377ABCAF271C": "7-Zip",
    52617221: "RAR",
    "424D": "BMP",
    "4F676753": "Ogg",
    494433: "MP3",
    "664C6143": "FLAC",
  };
  const type = /^52494646.{8}57454250/.test(hex)
    ? "WebP"
    : Object.entries(types).find(([prefix]) => hex.startsWith(prefix))?.[1];
  return [file.name, file.size + t(" 字节", " bytes"), type || t("未知格式", "Unknown format"), hex.match(/../g)?.join(" ")].join("\n");
}
function surface(w, h) {
  requireValue(
    w * h <= 24000000 && w <= 8192 && h <= 8192 && w > 0 && h > 0,
    t("请将图片控制在 2400 万像素、单边 8192 像素以内。", "Use an image up to 24 megapixels and 8,192 pixels per side."),
  );
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c.getContext("2d");
}
const encode = (ctx, type = "image/png") =>
  new Promise((resolve, reject) =>
    ctx.canvas.toBlob((b) => (b ? resolve(b) : reject(Error(t("无法导出，请缩小图片。", "Could not export the image. Try a smaller size.")))), type, 0.94),
  );
async function png(ctx) {
  const { width, height } = ctx.canvas;
  return {
    text: width + " × " + height + " px",
    preview: ctx.canvas,
    blob: await encode(ctx),
    filename: t("图片.png", "image.png"),
  };
}
async function picture(file, process) {
  const { image, url, type } = await decodeImageFile(file);
  try {
    const { naturalWidth: w, naturalHeight: h } = image;
    requireValue(
      w * h <= 24000000 && w <= 8192 && h <= 8192,
      t("图片单边最多 8192 像素，总面积最多 2400 万像素。", "Limit each side to 8,192 pixels and the total area to 24 megapixels."),
    );
    return await process(image, w, h, type);
  } finally {
    URL.revokeObjectURL(url);
  }
}
async function collage(files, { axis }) {
  requireValue(files.length >= 2, t("拼图至少需要两张图片。", "Choose at least two images for a collage."));
  const vertical = axis === "vertical";
  const sizes = [];
  for (const file of files) sizes.push(await picture(file, (_, w, h) => (vertical ? [w, h] : [h, w])));
  const side = Math.min(...sizes.map((pair) => pair[0]));
  const lengths = sizes.map(([w, h]) => Math.max(1, Math.round((side * h) / w)));
  const total = lengths.reduce((a, b) => a + b);
  const ctx = vertical ? surface(side, total) : surface(total, side);
  let offset = 0;
  for (const [i, file] of files.entries()) {
    const n = lengths[i];
    await picture(file, (img) =>
      vertical ? ctx.drawImage(img, 0, offset, side, n) : ctx.drawImage(img, offset, 0, n, side),
    );
    offset += n;
  }
  return png(ctx);
}
async function tile([file], { rows, cols }) {
  return picture(file, async (img, w, h) => {
    const parts = {};
    const icons = !rows;
    const x = icons ? 1 : limit(cols, Math.min(10, w)),
      y = icons ? 1 : limit(rows, Math.min(10, h));
    let bytes = 0;
    async function save(name, ctx) {
      const blob = await encode(ctx);
      bytes += blob.size;
      requireValue(bytes <= 100000000, t("导出数据超过 100 MB，请缩小图片。", "The export exceeds 100 MB. Try smaller images."));
      parts[name + ".png"] = new Uint8Array(await blob.arrayBuffer());
    }
    if (icons) {
      for (const n of [16, 32, 48, 180, 192, 512]) {
        const ctx = surface(n, n),
          scale = n / Math.max(w, h);
        ctx.drawImage(img, (n - w * scale) / 2, (n - h * scale) / 2, w * scale, h * scale);
        await save("icon-" + n, ctx);
      }
    } else {
      for (let r = 0; r < y; r++)
        for (let c = 0; c < x; c++) {
          const left = Math.floor((w * c) / x),
            top = Math.floor((h * r) / y);
          const ctx = surface(Math.floor((w * (c + 1)) / x) - left, Math.floor((h * (r + 1)) / y) - top);
          ctx.drawImage(img, -left, -top);
          await save(String(r * x + c + 1).padStart(2, "0"), ctx);
        }
    }
    return archive(parts, Object.keys(parts).join("\n"));
  });
}
async function watermark([file], opts, text) {
  requireValue(text && text.length <= 100, t("请输入 1 至 100 个字符的水印。", "Enter 1 to 100 characters for the watermark."));
  return picture(file, (img, w, h) => {
    const ctx = surface(w, h);
    ctx.drawImage(img, 0, 0);
    const font = Math.max(1, Math.round(Math.min(w, h) / 16));
    ctx.font = "bold " + font + "px sans-serif";
    ctx.fillStyle = opts.color;
    ctx.globalAlpha = limit(opts.alpha, 100) / 100;
    if (opts.mode === "corner") {
      ctx.textAlign = "right";
      ctx.fillText(text, w - font / 2, h - font / 2, 0.9 * w);
    } else {
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const gap = Math.max(font * 6, Math.max(w, h) / 35);
      const full = Math.hypot(w, h);
      ctx.translate(w / 2, h / 2);
      ctx.rotate(-Math.PI / 6);
      for (let x = 0; x <= full; x += gap)
        for (let y = -Math.ceil(full / gap); y <= Math.ceil(full / gap); y++) {
          ctx.fillText(text, x, y * gap, gap * 0.85);
          if (x) ctx.fillText(text, -x, y * gap, gap * 0.85);
        }
    }
    return png(ctx);
  });
}
function pageNumbers(range, total) {
  if (!range.trim()) return Array.from({ length: total }, (_, i) => i);
  const pages = [];
  for (const part of range.split(/[,，]/)) {
    const m = /^(\d+)(?:-(\d+))?$/.exec(part.trim());
    requireValue(m, t("请填写页码或范围，例如 3,1-2。", "Enter page numbers or ranges, such as 3,1-2."));
    const from = limit(m[1], total),
      to = limit(m[2] || m[1], total, from);
    requireValue(pages.length + to - from < 500, t("最多输出 500 页。", "Output is limited to 500 pages."));
    for (let i = from; i <= to; i++) pages.push(i - 1);
  }
  return pages;
}
async function pdfTask(files, opts, mode) {
  const { PDFDocument, degrees } = await import("./vendor/pdf.mjs");
  const out = await PDFDocument.create();
  const parts = {};
  let bytes = 0;
  for (const file of files) {
    if (mode === "images") {
      await picture(file, async (img, w, h) => {
        const ctx = surface(w, h);
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0);
        const blob = await encode(ctx, "image/jpeg");
        bytes += blob.size;
        requireValue(bytes <= 100000000, t("图片合计过大，请先压缩。", "The images are too large. Compress them first."));
        const photo = await out.embedJpg(await blob.arrayBuffer());
        out.addPage([w, h]).drawImage(photo, { width: w, height: h });
      });
      continue;
    }
    let src;
    try {
      src = await PDFDocument.load(await file.arrayBuffer());
    } catch {
      throw Error(t("无法读取 {1}，请选择有效且未加密的 PDF。", "Could not read {1}. Choose a valid PDF without encryption.", file.name));
    }
    const total = src.getPageCount();
    requireValue(total > 0 && total <= 500, t("单份 PDF 支持 1 至 500 页。", "Each PDF must contain 1 to 500 pages."));
    if (mode === "split") {
      for (let i = 0; i < total; i++) {
        const single = await PDFDocument.create();
        single.addPage((await single.copyPages(src, [i]))[0]);
        const data = await single.save();
        bytes += data.length;
        requireValue(bytes <= 100000000, t("拆分结果超过 100 MB，请先提取部分页面。", "The split files exceed 100 MB. Extract a smaller page range first."));
        parts[String(i + 1).padStart(3, "0") + ".pdf"] = data;
      }
      return { ...await archive(parts, total + t(" 个单页 PDF", " single-page PDFs")), pages: parts };
    }
    const ids = pageNumbers(opts.pages || "", total);
    requireValue(out.getPageCount() + ids.length <= 500, t("合并后最多 500 页。", "The merged PDF cannot exceed 500 pages."));
    const pages = await out.copyPages(src, ids);
    for (const page of pages) {
      out.addPage(page);
      if (opts.rotation)
        page.setRotation(degrees((page.getRotation().angle + Number(opts.rotation)) % 360));
      if (opts.numbers === "add")
        page.drawText(String(out.getPageCount()), { x: page.getWidth() / 2, y: 14, size: 11 });
    }
  }
  return {
    text: t("共 {1} 页 PDF", "PDF pages: {1}", out.getPageCount()),
    blob: new Blob([await out.save()], { type: "application/pdf" }),
    filename: t("文档.pdf", "document.pdf"),
  };
}
export const fileTools = {
  magic: filesTool("", false, [], magic),
  "image-info": filesTool(images, false, [], ([file]) =>
    picture(file, (_, w, h, type) => {
      let a = w,
        b = h;
      while (b) [a, b] = [b, a % b];
      return [
        file.name,
        type,
        w + " × " + h + " px",
        w / a + ":" + h / a,
        w * h + t(" 像素", " pixels"),
        file.size + t(" 字节", " bytes"),
      ].join("\n");
    }),
  ),
  placeholder: {
    example: t("可选文字，留空显示尺寸", "Optional text. Leave blank to show dimensions."),
    file: false,
    fields: [number("w", t("宽度", "Width"), 1200), number("h", t("高度", "Height"), 400), color(t("背景", "Background"), "#184b39")],
    run(text, opts) {
      const w = limit(opts.w, 8192),
        h = limit(opts.h, 8192),
        ctx = surface(w, h);
      ctx.fillStyle = opts.color;
      ctx.fillRect(0, 0, w, h);
      const [r, g, b] = opts.color
        .slice(1)
        .match(/../g)
        .map((x) => parseInt(x, 16));
      ctx.fillStyle = r * 0.299 + g * 0.587 + b * 0.114 > 145 ? "#111" : "white";
      ctx.font = Math.max(1, Math.round(Math.min(w, h) / 6)) + "px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text.trim() || w + " × " + h, w / 2, h / 2, w * 0.92);
      return png(ctx);
    },
  },
  watermark: {
    ...filesTool(
      images,
      false,
      [
        ["mode", t("位置", "Position"), [["corner", t("右下角", "Bottom right")], ["tile", t("平铺", "Tile")]]],
        color(t("文字", "Text"), "#ffffff"),
        number("alpha", t("不透明度 %", "Opacity (%)"), 60),
      ],
      watermark,
      true,
    ),
    example: t("输入水印文字", "Enter watermark text"),
  },
  collage: filesTool(images, true, [["axis", t("方向", "Direction"), [["vertical", t("纵向", "Vertical")], ["horizontal", t("横向", "Horizontal")]]]], collage),
  "image-grid": filesTool(images, false, [number("rows", t("行数", "Rows"), 3), number("cols", t("列数", "Columns"), 3)], tile),
  favicon: filesTool(images, false, [], tile),
  "image-pdf": filesTool(images, true, [], (files) => pdfTask(files, {}, "images")),
  "pdf-merge": filesTool(pdf, true, [], (files) => {
    requireValue(files.length > 1, t("请至少添加两份 PDF。", "Add at least two PDFs."));
    return pdfTask(files, {}, "merge");
  }),
  "pdf-split": filesTool(pdf, false, [], (files) => pdfTask(files, {}, "split")),
  "pdf-edit": filesTool(
    pdf,
    false,
    [
      ["pages", t("页码，留空保留全部", "Pages (blank for all)"), "text"],
      ["rotation", t("顺时针旋转（度）", "Clockwise rotation (°)"), [0, 90, 180, 270].map(v => [v, v])],
      ["numbers", t("页码标注", "Page numbers"), [["none", t("不添加", "None")], ["add", t("添加", "Add")]]],
    ],
    (files, opts) => pdfTask(files, opts, "edit"),
  ),
  rename: filesTool(
    "",
    true,
    [["prefix", t("前缀", "Prefix"), "text", t("文件-", "file-")], number("start", t("起始序号", "Starting number"), 1)],
    async (files, { prefix, start }) => {
      requireValue(
        /^[\p{L}\p{N} _-]{0,80}$/u.test(prefix),
        t("前缀可用文字、数字、空格、下划线和短横线。", "Use letters, digits, spaces, underscores or hyphens in the prefix."),
      );
      const first = limit(start, 999999, 0);
      const entries = {},
        lines = [];
      for (const [i, file] of files.entries()) {
        const name =
          prefix +
          String(first + i).padStart(3, "0") +
          (file.name.match(/\.[\p{L}\p{N}_-]+$/u)?.[0] || "");
        entries[name] = new Uint8Array(await file.arrayBuffer());
        lines.push(file.name + " → " + name);
      }
      return archive(entries, lines.join("\n"));
    },
  ),
};
