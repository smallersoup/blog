// Generate the format once using the same pinned WebAssembly engine and virtual
// filesystem as the browser. stdin is the unpacked TeX tree, stdout is the .fmt.
const { readFileSync, writeFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");
const { resolve } = require("node:path");

const root = resolve(__dirname, "../../../static/tools/tex-engine");
const tree = readFileSync(0);
const file = name => readFileSync(resolve(root, name));

// pdfTeX records the build date and time in the format.
process.env.TZ = "UTC";
class BuildDate extends Date {
  constructor(...args) { super(...(args.length ? args : [BuildDate.now()])); }
  static now() { return Date.UTC(2024, 3, 1); }
}

// Run the local worker with Node's WebAssembly runtime and the pinned binary.
// Only the worker startup is needed, without browser messaging or network I/O.
const context = {
  console, process, require, __dirname: root, TextDecoder, TextEncoder, performance,
  URL, setTimeout, clearTimeout, Date: BuildDate, self: {},
  wasm: file("swiftlatexpdftex.wasm"),
  packages: tree.buffer.slice(tree.byteOffset, tree.byteOffset + tree.byteLength),
  importScripts(name) {
    runInNewContext('Module.wasmBinary = wasm;\n' + file(name), context);
  },
  postMessage({ ready, error }) {
    if (!ready) throw Error(error);
    const result = runInNewContext(`
      installPackages(packages);
      if (_compileFormat() !== 0) throw Error(log);
      FS.readFile("/work/pdflatex.fmt");
    `, context);
    writeFileSync(1, result);
  },
};
runInNewContext(file("worker.js").toString(), context);
