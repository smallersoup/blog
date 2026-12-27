const maxFileBytes = 30_000_000;
export const extensions = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

async function readImageType(file) {
  if (file.size > maxFileBytes) throw new Error("图片超过 30 MB。");
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "image/jpeg";
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte)) return "image/png";
  const signature = String.fromCharCode(...bytes);
  if (signature.startsWith("RIFF") && signature.endsWith("WEBP")) return "image/webp";
  throw new Error("请选择有效的 JPG、PNG 或 WebP 图片。");
}

export async function decodeImageFile(file) {
  const type = await readImageType(file);
  const blob = file.slice(0, file.size, type);
  const url = URL.createObjectURL(blob);
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
    return { image, url, blob, type };
  } catch {
    URL.revokeObjectURL(url);
    throw new Error("无法读取图片，请检查文件是否损坏。");
  }
}

function clipboardFile(blob) {
  const extension = extensions[blob.type] || "png";
  return new File([blob], `剪贴板.${extension}`, { type: blob.type });
}

export function bindImageInput(onImage, onError) {
  const fileInput = document.getElementById("image-file");
  const dropZone = document.getElementById("drop-zone");
  document.getElementById("paste-image").addEventListener("click", async () => {
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const type = item.types.find((mime) => mime in extensions);
        if (type) {
          onImage(clipboardFile(await item.getType(type)));
          return;
        }
      }
      onError("剪贴板里没有可用的图片，请先复制截图或图片。");
    } catch {
      onError("无法读取剪贴板，请在页面上按 Ctrl+V 或 ⌘V 粘贴图片。");
    }
  });

  document.addEventListener("paste", (event) => {
    const image = Array.from(event.clipboardData?.items || [])
      .find((item) => item.kind === "file" && item.type.startsWith("image/"))?.getAsFile();
    if (!image) return;
    event.preventDefault();
    onImage(image.name ? image : clipboardFile(image));
  });

  fileInput.addEventListener("change", () => {
    if (fileInput.files[0]) onImage(fileInput.files[0]);
    fileInput.value = "";
  });

  for (const eventName of ["dragenter", "dragover"]) {
    dropZone.addEventListener(eventName, (event) => {
      event.preventDefault();
      dropZone.classList.add("dragging");
    });
  }
  dropZone.addEventListener("dragleave", (event) => {
    if (!dropZone.contains(event.relatedTarget)) dropZone.classList.remove("dragging");
  });
  dropZone.addEventListener("drop", (event) => {
    event.preventDefault();
    dropZone.classList.remove("dragging");
    const { files } = event.dataTransfer;
    if (files.length > 1) onError("请每次拖入一张图片。");
    else if (files[0]) onImage(files[0]);
  });
}
