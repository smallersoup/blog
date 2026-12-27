// The compiler only starts after an explicit request. Use a fresh worker for
// each document so neither package state nor temporary files survive a run.
function documentFor(input) {
  const source = input.trim();
  if (!source) throw new Error("请先输入公式或 LaTeX 文档。");
  if (source.length > 200000) throw new Error("单次编译最多支持 20 万个字符。");
  if (/\\documentclass\b/.test(source)) return input;

  // Leave display environments intact, wrap bare fragments in math mode.
  const standalone = /^(?:\$|\\[[(]|\\begin\{(?:equation|gather|align|alignat|flalign|multline|tikzpicture|circuitikz|tikzcd|displaymath)\*?\})/.test(source);
  const packages = ["amsmath", "amssymb", "mathtools", "xcolor", "cancel", "bm"];
  if (/\\ce\b/.test(source)) packages.push("mhchem");
  if (/\\(?:bra|ket|braket|dv|pdv|dd|vb|va|abs|norm|qty|expval|comm|grad|curl|laplacian)\b/.test(source)) packages.push("physics");
  if (/\\(?:SI|si|num|unit|pu)\b/.test(source)) packages.push("siunitx");
  if (/\\begin\{tikzpicture\}/.test(source)) packages.push("tikz");
  if (/\\begin\{axis\}/.test(source)) packages.push("pgfplots");
  if (/\\begin\{circuitikz\}/.test(source)) packages.push("circuitikz");
  if (/\\begin\{tikzcd\}/.test(source)) packages.push("tikz-cd");
  return [
    "\\documentclass{article}",
    "\\usepackage{" + packages.join(",") + "}",
    // MathJax's mhchem extension has a quantity command absent in pdfLaTeX.
    ...(/\\pu\b/.test(source) ? ["\\providecommand{\\pu}[1]{\\si{#1}}"] : []),
    "\\pagestyle{empty}",
    "\\begin{document}",
    standalone ? source : "\\[\n" + source + "\n\\]",
    "\\end{document}",
  ].join("\n");
}

function compileError({ error, log = "" }) {
  const first = log.lastIndexOf("\n! ");
  const context = log.match(/^! (?!Emergency stop| +==>).*$/m)?.[0];
  const line = log.match(/^l\.(\d+)\s*(.*)$/m);
  const missing = log.match(/File [`']([^']+)' not found/);
  const message = missing ? "本地编译器未包含 " + missing[1] + "，请移除该依赖或改用其他宏包。"
    : context || (first >= 0 ? log.slice(first + 1).split("\n")[0] : "");
  return new Error([error, message, line?.[0]].filter(Boolean).join(" ").slice(0, 540));
}

export async function compileLatex(source, { onStatus, signal } = {}) {
  const document = documentFor(source);
  if (signal?.aborted) throw signal.reason;
  if (!globalThis.WebAssembly || !globalThis.DecompressionStream) {
    throw new Error("当前浏览器不支持本地编译，请使用新版浏览器。");
  }
  onStatus?.("正在加载本地 PDF 编译器…");
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./tex-engine/worker.js", import.meta.url));
    const abort = () => finish(reject, signal.reason);
    let timer;
    function finish(callback, result) {
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
      worker.terminate();
      callback(result);
    }
    function timeout(ms) {
      clearTimeout(timer);
      timer = setTimeout(() => finish(reject, new Error("编译超时，请检查网络或简化文档。")), ms);
    }
    timeout(90000);
    signal?.addEventListener("abort", abort, { once: true });
    worker.onerror = () => finish(reject, new Error("编译器加载失败，请刷新页面重试。"));
    worker.onmessage = ({ data }) => {
      if (data.ready) {
        onStatus?.("正在加载本站 TeX 宏包…");
        worker.postMessage(document);
      } else if (data.status) {
        timeout(20000);
        onStatus?.(data.status);
      } else if (data.pdf) {
        finish(resolve, data.pdf);
      } else {
        finish(reject, compileError(data));
      }
    };
  });
}
