import { build } from "esbuild";
import { copyFile, readdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const buildRoot = fileURLToPath(new URL(".", import.meta.url));
// Hugo bundles this local ES module for both articles and tools, without npm in CI.
for (const [source, target] of [
  ["dist/web-vitals.js", "../../assets/js/web-vitals.js"],
  ["LICENSE", "../../static/js/web-vitals.LICENSE.txt"],
]) {
  await copyFile(resolve(buildRoot, "node_modules/web-vitals", source), resolve(buildRoot, target));
}
const outdir = resolve(buildRoot, "../../static/tools/vendor");
const entryDir = resolve(buildRoot, "vendor-entries");
const entryPoints = (await readdir(entryDir)).filter((name) => name.endsWith(".mjs")).sort()
  .map((name) => resolve(entryDir, name));

const { metafile } = await build({
  absWorkingDir: buildRoot,
  entryPoints,
  outdir,
  outExtension: { ".js": ".mjs" },
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
  minify: true,
  legalComments: "linked",
  metafile: true,
});

// Keep uncommon MathJax glyphs in lazy chunks. The worker has no CDN dependency.
const math = await build({
  absWorkingDir: buildRoot,
  entryPoints: ["math/worker.mjs"],
  outdir: resolve(outdir, "math"),
  outExtension: { ".js": ".mjs" },
  bundle: true,
  splitting: true,
  chunkNames: "[name]-[hash]",
  format: "esm",
  platform: "browser",
  target: "es2022",
  minify: true,
  legalComments: "linked",
  metafile: true,
});
Object.assign(metafile.inputs, math.metafile.inputs);

for (const file of ["pdf.min.mjs", "pdf.worker.min.mjs"]) {
  await copyFile(resolve(buildRoot, "node_modules/pdfjs-dist/build", file), resolve(outdir, file));
}
const upstreamPackages = new Set(["pdfjs-dist", "clean-css", "commander", "entities", "relateurl"]);
for (const path of Object.keys(metafile.inputs)) {
  const match = /(?:^|\/)node_modules\/((?:@[^/]+\/)?[^/]+)\//.exec(path);
  if (match) upstreamPackages.add(match[1]);
}

const notices = [];
for (const name of [...upstreamPackages].sort()) {
  const packagePath = resolve(buildRoot, "node_modules", name);
  const metadata = JSON.parse(await readFile(resolve(packagePath, "package.json"), "utf8"));
  const files = await readdir(packagePath, { withFileTypes: true });
  const licenses = files.filter((entry) => entry.isFile() && /license|copying|notice/i.test(entry.name))
    .map((entry) => resolve(packagePath, entry.name));
  if (name === "qrcode-generator") licenses.push(resolve(buildRoot, "upstream/qrcode-generator.txt"));
  if (name === "opencc-js") licenses.push(resolve(packagePath, "LICENSES/Apache-2.0.txt"));
  // The font package declares Apache-2.0 but omits its text from the npm tarball.
  if (name.startsWith("@mathjax/mathjax-") && metadata.license === "Apache-2.0") licenses.push(resolve(packagePath, "../src/LICENSE"));
  if (!licenses.length) throw new Error(`Author license file missing for ${name}`);
  const text = await Promise.all(licenses.map((path) => readFile(path, "utf8")));
  notices.push(`${name} ${metadata.version}\n\n${text.map((value) => value.replace(/\r\n/g, "\n").trim()).join("\n\n")}`);
}
await writeFile(resolve(outdir, "LICENSES.txt"), notices.join("\n\n" + "-".repeat(72) + "\n\n") + "\n");

for (const [source, target] of [["dist/mermaid.min.js", "mermaid.min.js"], ["LICENSE", "mermaid.LICENSE.txt"]]) {
  await copyFile(resolve(buildRoot, "node_modules/mermaid", source), resolve(outdir, target));
}
