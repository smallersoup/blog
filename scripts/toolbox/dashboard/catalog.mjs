// Run after Hugo when adding posts or tools.
import fs from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { pinyin } from "pinyin-pro";
const root = new URL("../../../", import.meta.url);
const source =
  process.argv[2] || fileURLToPath(new URL("public/index.json", root));
const pages = [source, resolve(dirname(source), "en/index.json")].flatMap(
  (file) => JSON.parse(fs.readFileSync(file)),
);
const catalog = {};
for (const { permalink, title, summary } of pages) {
  if (!/^\/(?:en\/)?(posts|tools)\/[^/]+\/$/.test(permalink)) continue;
  if (catalog[decodeURIComponent(permalink)]) continue;
  const parts = pinyin(title, {
    type: "array",
    toneType: "none",
    nonZh: "consecutive",
  });
  catalog[decodeURIComponent(permalink)] = [
    title,
    parts.join("").replace(/\s/g, ""),
    parts.map((s) => s.trim()[0]).join(""),
    (summary || "").slice(0, 120),
  ];
}
fs.writeFileSync(
  new URL("static/toolbox-stats/catalog.json", root),
  JSON.stringify(catalog, null, 1) + "\n",
);
