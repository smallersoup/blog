import { build } from "esbuild";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const buildRoot = fileURLToPath(new URL(".", import.meta.url));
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

const upstreamPackages = new Set(["clean-css", "commander", "entities", "relateurl"]);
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
  if (!licenses.length) throw new Error(`Author license file missing for ${name}`);
  const text = await Promise.all(licenses.map((path) => readFile(path, "utf8")));
  notices.push(`${name} ${metadata.version}\n\n${text.map((value) => value.replace(/\r\n/g, "\n").trim()).join("\n\n")}`);
}
await writeFile(resolve(outdir, "LICENSES.txt"), notices.join("\n\n" + "-".repeat(72) + "\n\n") + "\n");
