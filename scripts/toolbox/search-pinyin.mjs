// Regenerate after changing tool names or aliases: node scripts/toolbox/search-pinyin.mjs
import fs from "node:fs";
import { pinyin } from "pinyin-pro";

const root = new URL("../../", import.meta.url);
const directory = new URL("content/zh-cn/tools/", root);
const aliases = JSON.parse(fs.readFileSync(new URL("static/tools/search-aliases.json", root)));
const index = {};
for (const file of fs.readdirSync(directory).sort()) {
  const source = fs.readFileSync(new URL(file, directory), "utf8");
  const field = name => source.match(new RegExp('^' + name + ': *"?([^"\\n]+)', 'm'))?.[1];
  const tool = field("tool");
  if (!field("category")) continue;
  const phrases = [field("label"), field("title"), ...(aliases[tool] || "").split(" ")];
  const terms = new Set();
  for (const phrase of phrases) {
    if (!/\p{Script=Han}/u.test(phrase)) continue;
    const parts = pinyin(phrase, { type: "array", toneType: "none", nonZh: "consecutive" });
    terms.add(parts.join("").replace(/[^\p{L}\d]/gu, "").toLowerCase());
    terms.add(parts.map(s => s.trim()[0]).join("").toLowerCase());
  }
  index[tool] = [...terms].join(" ");
}
fs.writeFileSync(new URL("static/tools/search-pinyin.json", root), JSON.stringify(index, null, 2) + "\n");
