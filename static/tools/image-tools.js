(() => {
  const element = (id) => document.getElementById(id);
  const editor = element("editor");
  const mode = editor.dataset.mode;
  const fileInput = element("image-file");
  const dropZone = element("drop-zone");
  const form = element("image-settings");
  const fields = element("settings-fields");
  const processButton = element("process-image");
  const original = element("original");
  const originalImage = element("original-image");
  const format = element("format");
  const quality = element("quality");
  const widthInput = element("width");
  const heightInput = element("height");
  const lockRatio = element("lock-ratio");
  const aspect = element("aspect");
  const cropX = element("crop-x");
  const cropY = element("crop-y");
  const cropBox = element("crop-box");
  const result = element("result");
  const resultImage = element("result-image");
  const download = element("download");
  const status = element("image-status");

  const extensions = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
  const maxFileBytes = 30_000_000;
  const maxPixels = 24_000_000;
  const maxSide = 8192;
  let source;
  let outputUrl;
  let fileVersion = 0;
  let revision = 0;
  let processing = false;
  let dimensionAnchor = widthInput;

  function announce(message = "", error = false) {
    status.textContent = message;
    status.hidden = !message;
    status.toggleAttribute("data-error", error);
  }

  function clearResult() {
    revision += 1;
    if (outputUrl) URL.revokeObjectURL(outputUrl);
    outputUrl = undefined;
    result.hidden = true;
    resultImage.removeAttribute("src");
    download.removeAttribute("href");
  }

  function sizeLabel(bytes) {
    if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(2)} MB`;
    if (bytes >= 1000) return `${(bytes / 1000).toFixed(1)} KB`;
    return `${bytes} B`;
  }

  function formatSize(width, height) {
    return `${width} × ${height} px`;
  }

  function validateSize(width, height) {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
      throw new Error("请输入大于 0 的整数像素尺寸。");
    }
    if (width > maxSide || height > maxSide || width * height > maxPixels) {
      throw new Error("图片单边最多 8192 像素，总面积最多 2400 万像素。");
    }
  }

  async function readImageType(file) {
    const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "image/jpeg";
    if ([137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte)) {
      return "image/png";
    }
    const signature = String.fromCharCode(...bytes);
    if (signature.startsWith("RIFF") && signature.endsWith("WEBP")) return "image/webp";
    throw new Error("请选择有效的 JPG、PNG 或 WebP 图片。");
  }

  function outputType() {
    return format.value === "original" ? source?.type : format.value;
  }

  function cropRegion() {
    const { width, height } = source;
    const [ratioWidth, ratioHeight] = aspect.value.split(":").map(Number);
    const multiplier = Math.floor(Math.min(width / ratioWidth, height / ratioHeight));
    if (multiplier < 1) return null;
    const cropWidth = multiplier * ratioWidth;
    const cropHeight = multiplier * ratioHeight;
    return {
      x: Math.round((width - cropWidth) * Number(cropX.value) / 100),
      y: Math.round((height - cropHeight) * Number(cropY.value) / 100),
      width: cropWidth,
      height: cropHeight,
    };
  }

  function syncPreview() {
    const type = outputType();
    element("quality-control").hidden = !type || type === "image/png";
    element("quality-value").value = `${quality.value}%`;
    if (!cropBox || !source) return;
    const region = cropRegion();
    cropBox.hidden = !region;
    cropX.disabled = !region || region.width === source.width;
    cropY.disabled = !region || region.height === source.height;
    if (!region) return;
    cropBox.style.left = `${region.x / source.width * 100}%`;
    cropBox.style.top = `${region.y / source.height * 100}%`;
    cropBox.style.width = `${region.width / source.width * 100}%`;
    cropBox.style.height = `${region.height / source.height * 100}%`;
  }

  async function loadFile(file) {
    const current = ++fileVersion;
    fields.disabled = true;
    clearResult();
    if (source) URL.revokeObjectURL(source.url);
    source = undefined;
    original.hidden = true;
    originalImage.removeAttribute("src");
    dropZone.classList.remove("has-image");
    element("file-label").textContent = "选择或拖入图片";
    announce("正在读取图片…");

    let candidateUrl;
    try {
      if (file.size > maxFileBytes) throw new Error("这张图片超过 30 MB，请选择更小的文件。");
      const type = await readImageType(file);
      if (current !== fileVersion) return;
      candidateUrl = URL.createObjectURL(file.slice(0, file.size, type));
      const image = new Image();
      image.src = candidateUrl;
      try {
        await image.decode();
      } catch {
        throw new Error("无法读取这张图片，请检查文件是否损坏。");
      }
      if (current !== fileVersion) return;

      const { naturalWidth: width, naturalHeight: height } = image;
      validateSize(width, height);
      source = { file, type, width, height, image, url: candidateUrl };
      candidateUrl = undefined;
      originalImage.src = source.url;
      original.hidden = false;
      dropZone.classList.add("has-image");
      element("file-label").textContent = "更换图片";
      element("original-meta").textContent = `${file.name} · ${formatSize(width, height)} · ${sizeLabel(file.size)}`;

      if (widthInput) {
        widthInput.value = width;
        heightInput.value = height;
        dimensionAnchor = widthInput;
      }
      if (cropX) {
        cropX.value = 50;
        cropY.value = 50;
      }
      fields.disabled = false;
      syncPreview();
      announce("图片已就绪，可以调整输出设置。");
    } catch (error) {
      if (current === fileVersion) announce(error.message, true);
    } finally {
      if (candidateUrl) URL.revokeObjectURL(candidateUrl);
    }
  }

  function syncDimensions(target) {
    if (!widthInput || !source) return;
    if (target === widthInput || target === heightInput) dimensionAnchor = target;
    if (!lockRatio.checked || !dimensionAnchor.validity.valid) return;
    const value = dimensionAnchor.valueAsNumber;
    if (dimensionAnchor === widthInput) {
      heightInput.value = Math.max(1, Math.round(value * source.height / source.width));
    } else {
      widthInput.value = Math.max(1, Math.round(value * source.width / source.height));
    }
  }

  function encode(canvas, type, imageQuality) {
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (!blob) reject(new Error("浏览器未能生成图片，请尝试较小的尺寸。"));
        else if (blob.type !== type) reject(new Error("当前浏览器无法导出该格式，请尝试其他格式。"));
        else resolve(blob);
      }, type, imageQuality);
    });
  }

  async function renderImage() {
    const file = source.file;
    const type = outputType();
    const region = aspect ? cropRegion() : { x: 0, y: 0, width: source.width, height: source.height };
    if (!region) throw new Error("图片太小，无法按这个比例裁剪。请选择其他比例。");
    const width = widthInput ? widthInput.valueAsNumber : region.width;
    const height = heightInput ? heightInput.valueAsNumber : region.height;
    validateSize(width, height);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    try {
      const context = canvas.getContext("2d");
      if (!context) throw new Error("浏览器无法创建图片，请尝试较小的尺寸。");
      if (type === "image/jpeg") {
        context.fillStyle = "#fff";
        context.fillRect(0, 0, width, height);
      }
      context.imageSmoothingQuality = "high";
      context.drawImage(source.image, region.x, region.y, region.width, region.height, 0, 0, width, height);
      const blob = await encode(canvas, type, Number(quality.value) / 100);
      return { blob, file, type, width, height };
    } finally {
      canvas.width = 0;
      canvas.height = 0;
    }
  }

  function showResult({ blob, file, type, width, height }) {
    outputUrl = URL.createObjectURL(blob);
    resultImage.src = outputUrl;
    download.href = outputUrl;
    const stem = file.name.replace(/\.[^.]+$/, "") || "image";
    download.download = `${stem}-${mode}.${extensions[type]}`;
    const comparison = Math.round((1 - blob.size / file.size) * 100);
    const change = comparison > 0 ? ` · 减少 ${comparison}%` :
      blob.size > file.size ? " · 比原图大" : " · 与原图体积接近";
    element("result-meta").textContent = `${extensions[type].toUpperCase()} · ${formatSize(width, height)} · ${sizeLabel(blob.size)}${change}`;
    result.hidden = false;
    announce("处理完成，可以下载图片。");
  }

  fileInput.addEventListener("change", () => {
    if (fileInput.files[0]) loadFile(fileInput.files[0]);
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
    if (files.length > 1) announce("请每次拖入一张图片。", true);
    else if (files[0]) loadFile(files[0]);
  });

  form.addEventListener("input", (event) => {
    clearResult();
    syncDimensions(event.target);
    syncPreview();
    announce();
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!source || processing) return;
    clearResult();
    const current = revision;
    processing = true;
    processButton.disabled = true;
    announce("正在处理图片…");
    try {
      const image = await renderImage();
      if (revision === current) showResult(image);
    } catch (error) {
      if (revision === current) announce(error.message, true);
    } finally {
      processing = false;
      processButton.disabled = false;
    }
  });

  editor.hidden = false;
})();
