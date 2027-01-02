import { t } from "./locale.js";
import { byId, copyText, downloadFile, readText } from "./common.js";
import { mountFullscreen } from "./fullscreen.js";
import { subjects, symbols, commands } from "./latex-library.js";
import { createRenderer } from "./math-render.js";
import { exportFormula, openPDF } from "./latex-export.js";

const el = id => byId("tex-" + id);
const workspace = el("workspace");
const output = el("output");
const renderer = createRenderer();
let revision = 0;
let timer;
let rendering = false;
let documentMode = false;
let display = true;
let zoom = 100;
let mathml = "";
let currentPDF;
let pdfView;
let pageIndex = 1;
let compileJob;
let errorOffset;
// Hugo supplies a working textarea and the starter graphic. Keep edits and
// selections made before the module arrived, including an already focused field.
const field = el("plain");
const starter = field.defaultValue;
const starterSVG = output.querySelector("svg");
const defaultHint = el("message").textContent;
let editor;
let composing = false;
let basicMode = false;
field.addEventListener("compositionstart", () => { composing = true; });
field.addEventListener("compositionend", () => { composing = false; });
field.addEventListener("input", () => { invalidate(); position(); });
for (const event of ["select", "click", "keyup"]) field.addEventListener(event, position);
async function loadEditor() {
  try {
    const modules = await import("./vendor/latex-editor.mjs");
    if (composing) {
      await new Promise(resolve => field.addEventListener("compositionend", resolve, { once: true }));
    }
    enhance(modules);
  } catch {
    basicMode = true;
    if (!documentMode && !el("bottom").hasAttribute("data-error")) message(editingHint());
  }
}
if (document.activeElement === field) loadEditor();
else field.addEventListener("focus", loadEditor, { once: true });

function enhance({
  EditorView, keymap, lineNumbers, highlightActiveLine, drawSelection, defaultKeymap, history,
  historyKeymap, autocompletion, completionKeymap, acceptCompletion, StreamLanguage,
  HighlightStyle, syntaxHighlighting, bracketMatching, stexMath, tags,
}) {
  const completions = commands.map(name => ({ label: "\\" + name, type: "function" }));

  const focused = document.activeElement === field;
  const { selectionStart, selectionEnd, selectionDirection, value, scrollTop } = field;
  const selection = selectionDirection === "backward"
    ? { anchor: selectionEnd, head: selectionStart }
    : { anchor: selectionStart, head: selectionEnd };
  editor = new EditorView({
    doc: value,
    selection,
    parent: el("editor"),
    extensions: [
      EditorView.contentAttributes.of({
        "aria-labelledby": "tex-label", "aria-multiline": "true", spellcheck: "false",
        autocorrect: "off", autocapitalize: "off",
      }),
      StreamLanguage.define(stexMath),
      syntaxHighlighting(HighlightStyle.define([
        { tag: [tags.tagName, tags.keyword, tags.atom], color: "var(--tex-command)" },
        { tag: tags.number, color: "var(--tex-number)" },
        { tag: tags.bracket, color: "var(--tex-brace)" },
        { tag: tags.comment, color: "var(--muted)", fontStyle: "italic" },
      ])),
      history(), drawSelection(), lineNumbers(), highlightActiveLine(), bracketMatching(), EditorView.lineWrapping,
      autocompletion({
        defaultKeymap: false,
        interactionDelay: 0,
        override: [context => {
          const word = context.matchBefore(/\\[a-zA-Z]*/);
          if (!word) return null;
          return { from: word.from, options: completions, validFor: /^\\[a-zA-Z]*$/ };
        }],
      }),
      keymap.of([...completionKeymap, { key: "Tab", run: acceptCompletion }, ...historyKeymap, ...defaultKeymap]),
      EditorView.updateListener.of(update => {
        if (update.docChanged) invalidate();
        if (update.docChanged || update.selectionSet) position();
      }),
    ],
  });
  field.remove();
  editor.scrollDOM.scrollTop = scrollTop;
  if (focused) editor.focus();
  position();
}

function source() { return editor ? editor.state.doc.toString() : field.value; }
function lineAt(offset) {
  if (editor) return editor.state.doc.lineAt(offset);
  const before = field.value.slice(0, offset);
  return { number: before.split("\n").length, from: before.lastIndexOf("\n") + 1 };
}
function position() {
  const head = editor ? editor.state.selection.main.head : field.selectionEnd;
  const line = lineAt(head);
  el("position").textContent = t("行 {1} · 列 {2}", "Line {1} · Column {2}", line.number, head - line.from + 1);
}
function insert(text, replace = false) {
  if (!editor) {
    if (replace) field.value = text;
    else field.setRangeText(text, field.selectionStart, field.selectionEnd, "end");
    field.focus();
    invalidate();
    position();
    return;
  }
  const range = editor.state.selection.main;
  const from = replace ? 0 : range.from;
  const to = replace ? editor.state.doc.length : range.to;
  editor.dispatch({ changes: { from, to, insert: text }, selection: { anchor: from + text.length }, scrollIntoView: true });
  editor.focus();
}
function message(text = "", error = false) {
  el("message").textContent = text;
  el("bottom").toggleAttribute("data-error", error);
  el("locate").hidden = true;
}
function fail(error, offset) {
  let reason = error.message || String(error);
  if (reason.includes("Undefined control sequence")) reason = reason.replace("Undefined control sequence", t("无法识别命令", "Unknown command"));
  if (reason === "Missing close brace") reason = t("缺少右花括号 }", "Missing closing brace }");
  if (Number.isFinite(offset)) {
    errorOffset = Math.max(0, Math.min(source().length, offset));
    const line = lineAt(errorOffset);
    message(t("第 {1} 行，第 {2} 列附近 · {3}", "Near line {1}, column {2} · {3}", line.number, errorOffset - line.from + 1, reason), true);
    el("locate").hidden = false;
  } else message(reason, true);
}
el("locate").onclick = () => {
  if (!editor) {
    field.setSelectionRange(errorOffset, errorOffset);
    field.focus();
    position();
    return;
  }
  editor.dispatch({ selection: { anchor: errorOffset }, scrollIntoView: true });
  editor.focus();
};
function prompt(text) {
  output.replaceChildren();
  el("prompt").textContent = text;
  el("prompt").hidden = !text;
}
function pressed(id, value) { el(id).setAttribute("aria-pressed", String(value)); }
function setExportState(ready) {
  for (const id of ["svg", "png", "mathml", "pdf"]) el(id).disabled = !ready;
}

function unwrap(text) {
  const trimmed = text.trim();
  for (const [start, end, block] of [["$$", "$$", true], ["\\[", "\\]", true], ["\\(", "\\)", false], ["$", "$", false]]) {
    if (trimmed.startsWith(start) && trimmed.endsWith(end) && trimmed.length >= start.length + end.length) {
      return { body: trimmed.slice(start.length, -end.length), block, offset: text.indexOf(trimmed) + start.length };
    }
  }
  return { body: text, offset: 0 };
}

function editingHint() {
  if (basicMode) return t("高级编辑器暂不可用，可继续编辑和预览。", "The advanced editor is unavailable. You can still edit and preview the source.");
  return defaultHint;
}

function invalidate() {
  revision++;
  clearTimeout(timer);
  compileJob?.abort();
  compileJob = null;
  if (rendering) renderer.dispose();
  el("stage").removeAttribute("aria-busy");
  rendering = false;
  currentPDF = null;
  pdfView?.close();
  pdfView = null;
  mathml = "";
  el("pages").hidden = true;
  el("compile").textContent = t("编译 PDF", "Compile PDF");
  const empty = !source().trim();
  el("compile").disabled = empty;
  el("copy").disabled = el("save").disabled = empty;
  setExportState(false);
  message(documentMode ? t("首次编译需加载约 12.5 MB 引擎和宏包，暂不支持中文文档。", "The first compilation downloads about 12.5 MB of software and packages. Chinese fonts are unavailable.") : editingHint());
  if (documentMode) return prompt(t("点击「编译 PDF」预览文档", "Click “Compile PDF” to preview your document"));
  if (!output.firstChild) prompt(t("正在加载公式预览…", "Loading the formula preview…"));
  if (empty) return prompt(t("在源码区输入公式或选择学科模板", "Enter a formula or choose a template"));
  if (/\\(?:documentclass|begin\s*\{document\})/.test(source())) {
    return prompt(t("这是完整文档，请切换到「文档编译」", "Switch to Document mode to compile a full document"));
  }
  if (display && source() === starter) return preview();
  timer = setTimeout(preview, 220);
}

async function preview() {
  clearTimeout(timer);
  if (documentMode || rendering || !source().trim()) return;
  const request = revision;
  const { body, block, offset } = unwrap(source());
  if (block !== undefined) setDisplay(block);
  rendering = true;
  el("stage").setAttribute("aria-busy", "true");
  try {
    if (display && body === starter) {
      if (!output.contains(starterSVG)) {
        prompt("");
        output.append(starterSVG);
      }
      mathml = output.dataset.mathml;
    } else {
      const result = await renderer(body, { display, reset: true });
      if (request !== revision) return;
      prompt("");
      const svg = new DOMParser().parseFromString(result.svg, "image/svg+xml").documentElement;
      svg.setAttribute("aria-label", body);
      output.append(svg);
      mathml = result.mathml;
    }
    setExportState(true);
  } catch (error) {
    if (request !== revision) return;
    prompt(t("公式暂时无法显示，请检查源码", "Check your source. The formula could not be displayed."));
    fail(error, error.position + offset);
  } finally {
    if (request === revision) {
      rendering = false;
      el("stage").removeAttribute("aria-busy");
    }
  }
}

function setDisplay(value) {
  display = value;
  pressed("display", value);
  pressed("inline", !value);
}
function changeDisplay(value) {
  const { body, block } = unwrap(source());
  setDisplay(value);
  if (block !== undefined && block !== value) {
    insert(value ? "\\[" + body + "\\]" : "\\(" + body + "\\)", true);
  } else invalidate();
}
el("display").onclick = () => changeDisplay(true);
el("inline").onclick = () => changeDisplay(false);
function resize(value) {
  zoom = Math.max(50, Math.min(value, 300));
  el("scale").textContent = zoom + "%";
  output.style.fontSize = zoom * 0.24 + "px";
  el("smaller").disabled = zoom === 50;
  el("larger").disabled = zoom === 300;
}
el("smaller").onclick = () => resize(zoom - 25);
el("larger").onclick = () => resize(zoom + 25);
el("scale").onclick = () => resize(100);

const templates = [];
for (const subject of subjects) {
  const group = document.createElement("optgroup");
  group.label = subject.name;
  for (const [name, text] of subject.items) {
    group.append(new Option(name, String(templates.length)));
    templates.push(text);
  }
  el("templates").append(group);
}
el("templates").options[0].textContent = t("学科模板 · {1}", "Templates · {1}", templates.length);
el("templates").addEventListener("change", event => {
  const sample = templates[event.target.value];
  if (sample === undefined) return;
  event.target.value = "";
  insert(sample, true);
  if (documentMode) mode(false);
  setDisplay(true);
});
for (const group of symbols.slice(1)) el("group").add(new Option(group.name, String(el("group").length)));
function symbolStrip() {
  const strip = el("insert");
  const items = symbols[el("group").selectedIndex].items;
  items.forEach(([name, text], index) => {
    const button = strip.children[index] || document.createElement("button");
    if (button.textContent !== name) button.textContent = name;
    button.title = text;
    button.classList.toggle("word", /[\u4e00-\u9fff]|[a-z]{4}/i.test(name));
    button.onclick = () => insert(text);
    if (!button.parentNode) strip.append(button);
  });
  while (strip.childElementCount > items.length) strip.lastElementChild.remove();
  strip.scrollLeft = 0;
}
el("group").onchange = symbolStrip;
symbolStrip();

el("file").onchange = async event => {
  const file = event.target.files[0];
  event.target.value = "";
  if (!file) return;
  try {
    const text = await readText(file, "auto");
    insert(text.replace(/\r\n?/g, "\n"), true);
    if (/\\documentclass/.test(text)) mode(true);
  } catch (error) { fail(error); }
};
el("clear").onclick = () => insert("", true);
el("save").onclick = () => downloadFile(source(), t("公式.tex", "formula.tex"), "application/x-tex;charset=utf-8");
async function copy(text, label) {
  try { await copyText(text); message(t("{1}已复制。", "{1} copied.", label)); }
  catch (error) { fail(error); }
}
el("copy").onclick = () => copy(source(), t("源码", "Source"));
el("mathml").onclick = () => copy(mathml, "MathML");
for (const format of ["png", "svg", "pdf"]) {
  el(format).onclick = async () => {
    if (documentMode) return downloadFile(currentPDF, t("文档.pdf", "document.pdf"), "application/pdf");
    try {
      const blob = await exportFormula(output.querySelector("svg"), format);
      downloadFile(blob, t("公式.", "formula.") + format);
    } catch (error) { fail(error); }
  };
}

function mode(doc) {
  documentMode = doc;
  workspace.toggleAttribute("data-document", doc);
  pressed("live", !doc);
  pressed("document", doc);
  el("preview-label").textContent = doc ? t("PDF 预览", "PDF preview") : t("实时预览", "Live preview");
  el("engine").textContent = doc ? "pdfLaTeX" : "MathJax 4";
  el("compile").hidden = !doc;
  el("example").hidden = !doc;
  for (const id of ["mathml", "svg", "png", "zoom", "view"]) el(id).hidden = doc;
  el("pdf").textContent = doc ? t("下载 PDF", "Download PDF") : "PDF";
  invalidate();
}
el("example").onclick = () => insert(String.raw`\documentclass{article}
\usepackage{amsmath,amssymb}
\begin{document}
\section*{Gaussian integral}
\begin{equation}
  \int_{-\infty}^{\infty}e^{-x^2}\,dx
  = \sqrt{\pi}
\end{equation}
\end{document}`, true);
el("live").onclick = () => { if (documentMode) mode(false); };
el("document").onclick = () => { if (!documentMode) mode(true); };

async function drawPage(index) {
  const active = pdfView;
  if (!active || index < 1 || index > active.count) return;
  pageIndex = index;
  el("prev").disabled = index === 1;
  el("next").disabled = index === active.count;
  el("page").textContent = `${index} / ${active.count}`;
  try {
    const image = await active.draw(index);
    if (pdfView !== active || pageIndex !== index) return;
    prompt("");
    output.append(image);
    el("stage").scrollTop = 0;
    el("pages").hidden = false;
  } catch (error) {
    if (pdfView === active) fail(error);
  }
}
el("prev").onclick = () => drawPage(pageIndex - 1);
el("next").onclick = () => drawPage(pageIndex + 1);
async function compile() {
  if (compileJob) return invalidate();
  if (!source().trim()) return;
  invalidate();
  const job = new AbortController();
  compileJob = job;
  el("compile").textContent = t("取消编译", "Cancel compilation");
  prompt(t("正在加载编译器…", "Loading compiler…"));
  try {
    const { compileLatex } = await import("./latex-compile.js");
    if (job.signal.aborted) return;
    const bytes = await compileLatex(source(), {
      signal: job.signal,
      onStatus(text) { if (!job.signal.aborted) prompt(text); },
    });
    if (job.signal.aborted) return;
    currentPDF = bytes;
    el("pdf").disabled = false;
    message(t("编译成功，可下载 PDF。", "Your PDF is ready to download."));
    const view = await openPDF(bytes);
    if (job.signal.aborted) return view.close();
    pdfView = view;
    await drawPage(1);
  } catch (error) {
    if (job.signal.aborted) return;
    prompt(currentPDF ? t("请下载 PDF 查看结果", "Download the PDF to view it") : t("未能生成 PDF，请查看下方提示", "Could not generate a PDF. Check the message below."));
    const line = /\\documentclass\b/.test(source()) && Number(/(?:l\.|第\s*)(\d+)/.exec(error.message)?.[1]);
    const lines = source().split("\n");
    const offset = line > 0 && line <= lines.length
      ? lines.slice(0, line - 1).reduce((total, text) => total + text.length + 1, 0)
      : undefined;
    fail(error, offset);
  } finally {
    if (compileJob === job) {
      compileJob = null;
      el("compile").textContent = t("编译 PDF", "Compile PDF");
    }
  }
}
el("compile").onclick = compile;

mountFullscreen(el("focus"), workspace, () => editor?.requestMeasure());
document.addEventListener("keydown", e => {
  if (e.defaultPrevented || e.isComposing || !byId("choice-menu").hidden || byId("key-guide").open) return;
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !documentMode) {
    e.preventDefault();
    preview();
  }
});
position();
invalidate();
for (const controls of workspace.querySelectorAll("[inert]")) controls.inert = false;
workspace.removeAttribute("data-pending");
