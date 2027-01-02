// SwiftLaTeX PDFTeX 0.3.0, AGPL-3.0. Local worker adaptation, 2026-12-28.
// See NOTICE.txt for upstream sources. Each job gets a new, disposable virtual filesystem.
const english = self.name === "en";
let log = "";
function logLine(line) {
  log = (log + line + "\n").slice(-12000);
}
function fail(reason) {
  postMessage({ error: String(reason), log });
  self.close();
}

const Module = {
  print: logLine,
  printErr: logLine,
  preRun() {
    FS.mkdir("/tex");
    FS.mkdir("/work");
    FS.chdir("/work");
  },
  postRun() {
    postMessage({ ready: true });
  },
  onAbort: () => fail(english ? "The pdfTeX engine failed to start or run." : "pdfTeX 引擎启动或运行失败。"),
};

// No remote file resolver. The only available packages are in the bundled TeX tree.
function kpse_find_file_impl(pointer, format) {
  let name = UTF8ToString(pointer);
  if (format === 3 && !name.endsWith(".tfm")) name += ".tfm";
  if (format === 26 && name.startsWith("glyphtounicode") && !name.endsWith(".tex")) name += ".tex";
  const path = "/tex/" + name;
  if (name.includes("/") || !FS.analyzePath(path).exists) return 0;
  const data = intArrayFromString(path);
  const addr = _malloc(data.length);
  HEAPU8.set(data, addr);
  return addr;
}
function kpse_find_pk_impl() { return 0; }

function installPackages(buffer) {
  const size = new DataView(buffer).getUint32(0, true);
  const directory = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size)));
  let offset = size + 4;
  for (const [name, length] of directory) {
    if (!name || name.includes("/") || !Number.isSafeInteger(length) || length < 0) {
      throw new Error(english ? "The package index is corrupt." : "宏包索引损坏。");
    }
    let bytes = new Uint8Array(buffer, offset, length);
    if (name === "swiftlatexpdftex.fmt") {
      // Undo the byte grouping in build.py, also for the partial final word.
      const format = new Uint8Array(length);
      let index = 0;
      for (let i = 0; i < 8; i++) {
        for (let j = i; j < length; j += 8) format[j] = bytes[index++];
      }
      bytes = format;
    }
    FS.writeFile("/tex/" + name, bytes, { canOwn: true });
    offset += length;
  }
}

self.onmessage = async ({ data: source }) => {
  try {
    const response = await fetch("texlive.bin", { mode: "same-origin" });
    if (!response.ok) throw new Error(english ? "Could not load the TeX packages." : "无法加载 TeX 宏包。");
    const stream = response.body.pipeThrough(new DecompressionStream("gzip"));
    installPackages(await new Response(stream).arrayBuffer());
    // Only take a heap snapshot for a possible cross-reference pass.
    const snapshot = HEAPU8.slice();
    FS.writeFile("/work/main.tex", source);
    const setMain = cwrap("setMainEntry", "number", ["string"]);
    for (let pass = 1; pass <= 2; pass++) {
      postMessage({ status: english ? "Compiling PDF (pass " + pass + ")…" : "正在编译 PDF（第 " + pass + " 遍）…" });
      for (const stream of FS.streams.slice()) {
        if (stream && stream.fd > 2) FS.close(stream);
      }
      if (pass > 1) HEAPU8.set(snapshot);
      FS.chdir("/work");
      log = "";
      setMain("main.tex");
      if (_compileLaTeX() !== 0) return fail(english ? "LaTeX compilation failed." : "LaTeX 编译失败。");
      if (!/Rerun to get|undefined references/i.test(log)) break;
    }
    if (!FS.analyzePath("/work/main.pdf").exists) return fail(english ? "No PDF was generated. Check the document source." : "没有生成 PDF，请检查文档内容。");
    const pdf = FS.readFile("/work/main.pdf");
    postMessage({ pdf }, [pdf.buffer]);
    self.close();
  } catch (err) {
    fail(err.message || (english ? "Check the input and WebAssembly support in your browser." : "请检查输入和浏览器的 WebAssembly 支持。"));
  }
};
importScripts("./runtime.js");
