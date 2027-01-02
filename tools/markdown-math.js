import { t } from "./locale.js";
// Let Marked handle code fences, backticks, escapes, links and raw HTML. Match
// formulas at token boundaries, before Markdown interprets TeX underscores.
function readFormula(src, block) {
  const start = block ? /^ {0,3}(\$\$|\\\[)/.exec(src) : /^(\$\$?|\\[([])/.exec(src);
  if (!start) return;
  const open = start[1];
  const close = open === "\\[" ? "\\]" : open === "\\(" ? "\\)" : open;
  const display = open === "$$" || open === "\\[";
  const offset = start[0].length;
  if (open === "$" && /\s/.test(src[offset])) return;
  for (let i = offset; i < src.length; i++) {
    if (src.startsWith(close, i)) {
      const end = i + close.length;
      // Avoid treating prices such as "$5 and $10" as one equation.
      if (open === "$" && (/\s/.test(src[i - 1]) || /\d/.test(src[end]))) return;
      if (block && !/^[ \t]*(?:\n|$)/.test(src.slice(end))) return;
      const text = src.slice(offset, i).trim();
      if (!text) return;
      return {
        type: block ? "mathBlock" : "mathInline",
        raw: src.slice(0, end),
        text,
        display,
      };
    }
    if (src[i] === "\n" && (!display || src[i + 1] === "\n")) return;
    if (src[i] === "\\") i++;
  }
}

const extensions = [
  {
    name: "mathBlock",
    level: "block",
    start(src) {
      const match = /\n(?= {0,3}(?:\$\$|\\\[))/.exec(src);
      if (match) return match.index + 1;
    },
    tokenizer(src) { return readFormula(src, true); },
    renderer(token) { return token.html + "\n"; },
  },
  {
    name: "mathInline",
    level: "inline",
    start(src) { return src.search(/\$|\\[([]/); },
    tokenizer(src) {
      if (!this.lexer.state.inRawBlock && !this.lexer.state.inLink) return readFormula(src, false);
    },
    renderer(token) { return token.html; },
  },
];

export async function markdownWithMath(value, Marked, isCurrent = () => true) {
  const parser = new Marked({
    extensions,
    hooks: {
      // A multiplication sign or index inside math must not end surrounding
      // Markdown emphasis. This is Marked's lookahead copy, not the TeX input.
      emStrongMask(src) {
        return src.replace(/\$(?![\s$])[^$\n]*[^\s$\n]\$(?!\d)/g, math => math.replace(/[*_]/g, "x"));
      },
    },
  });
  const tokens = parser.lexer(value);
  const formulas = [];
  parser.walkTokens(tokens, token => {
    if (token.type === "mathBlock" || token.type === "mathInline") formulas.push(token);
  });
  if (!formulas.length) return parser.parser(tokens);

  const { createRenderer } = await import("./math-render.js");
  const render = await createRenderer();
  let warning;
  try {
    // A document shares its macro definitions in reading order, but the next
    // conversion starts fresh. Superseded jobs can stop between equations.
    for (const [index, token] of formulas.entries()) {
      if (!isCurrent()) return;
      const span = document.createElement("span");
      if (token.display) span.style.cssText = "display:block;text-align:center;overflow-x:auto;margin:1em 0";
      try {
        const { svg } = await render(token.text, { display: token.display });
        span.setAttribute("role", "math");
        span.setAttribute("aria-label", token.text);
        span.innerHTML = svg;
      } catch (error) {
        warning ??= t("第 {1} 处公式未能渲染，已保留原文。{2}", "Could not render formula {1}. The original text was preserved. {2}", index + 1, error.message);
        span.title = error.message;
        span.textContent = token.raw.trim();
      }
      token.html = span.outerHTML;
    }
  } finally {
    render.dispose();
  }
  return { text: parser.parser(tokens), message: warning };
}
