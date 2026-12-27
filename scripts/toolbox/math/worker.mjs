import { mathjax } from "@mathjax/src/js/mathjax.js";
import { CommandMap } from "@mathjax/src/js/input/tex/TokenMap.js";
import { Configuration } from "@mathjax/src/js/input/tex/Configuration.js";
import TexError from "@mathjax/src/js/input/tex/TexError.js";
import { TeX } from "@mathjax/src/js/input/tex.js";
import { SVG } from "@mathjax/src/js/output/svg.js";
import { liteAdaptor } from "@mathjax/src/js/adaptors/liteAdaptor.js";
import { RegisterHTMLHandler } from "@mathjax/src/js/handlers/html.js";
import { SerializedMmlVisitor } from "@mathjax/src/js/core/MmlTree/SerializedMmlVisitor.js";
import "@mathjax/src/js/input/tex/base/BaseConfiguration.js";
import "@mathjax/src/js/input/tex/ams/AmsConfiguration.js";
import "@mathjax/src/js/input/tex/amscd/AmsCdConfiguration.js";
import "@mathjax/src/js/input/tex/newcommand/NewcommandConfiguration.js";
import "@mathjax/src/js/input/tex/textmacros/TextMacrosConfiguration.js";
import "@mathjax/src/js/input/tex/textcomp/TextcompConfiguration.js";
import "@mathjax/src/js/input/tex/boldsymbol/BoldsymbolConfiguration.js";
import "@mathjax/src/js/input/tex/bbox/BboxConfiguration.js";
import "@mathjax/src/js/input/tex/cancel/CancelConfiguration.js";
import "@mathjax/src/js/input/tex/cases/CasesConfiguration.js";
import "@mathjax/src/js/input/tex/centernot/CenternotConfiguration.js";
import "@mathjax/src/js/input/tex/color/ColorConfiguration.js";
import "@mathjax/src/js/input/tex/colortbl/ColortblConfiguration.js";
import "@mathjax/src/js/input/tex/empheq/EmpheqConfiguration.js";
import "@mathjax/src/js/input/tex/extpfeil/ExtpfeilConfiguration.js";
import "@mathjax/src/js/input/tex/gensymb/GensymbConfiguration.js";
import "@mathjax/src/js/input/tex/mathtools/MathtoolsConfiguration.js";
import "@mathjax/src/js/input/tex/mhchem/MhchemConfiguration.js";
import "@mathjax/src/js/input/tex/braket/BraketConfiguration.js";
import "@mathjax/src/js/input/tex/physics/PhysicsConfiguration.js";
import "@mathjax/src/js/input/tex/upgreek/UpgreekConfiguration.js";
import "@mathjax/src/js/input/tex/unicode/UnicodeConfiguration.js";
import "@mathjax/src/js/input/tex/verb/VerbConfiguration.js";
import "@mathjax/src/js/input/tex/units/UnitsConfiguration.js";
import "@mathjax/src/js/input/tex/dsfont/DsfontConfiguration.js";
import "@mathjax/src/js/input/tex/bbm/BbmConfiguration.js";
import "@mathjax/src/js/input/tex/bboldx/BboldxConfiguration.js";
import "@mathjax/src/js/input/tex/enclose/EncloseConfiguration.js";
import "@mathjax/src/js/input/tex/bussproofs/BussproofsConfiguration.js";

import { MathJaxNewcmFont } from "@mathjax/mathjax-newcm-font/js/svg.js";
import { MathJaxMhchemFontExtension } from "@mathjax/mathjax-mhchem-font-extension/js/svg.js";
import { MathJaxBbmFontExtension } from "@mathjax/mathjax-bbm-font-extension/js/svg.js";
import { MathJaxBboldxFontExtension } from "@mathjax/mathjax-bboldx-font-extension/js/svg.js";
import { MathJaxDsfontFontExtension } from "@mathjax/mathjax-dsfont-font-extension/js/svg.js";

for (const font of [MathJaxMhchemFontExtension, MathJaxBbmFontExtension, MathJaxBboldxFontExtension, MathJaxDsfontFontExtension]) {
  MathJaxNewcmFont.addExtension(font);
}

const packages = "base ams amscd newcommand textmacros textcomp boldsymbol bbox cancel cases centernot color colortbl empheq extpfeil gensymb mathtools mhchem braket physics upgreek unicode verb units dsfont bbm bboldx enclose bussproofs".split(" ");
// Resolve only prebundled extensions. Keep the standard division sign unless the
// author explicitly requests physics. Its longer \\divergence is always available.
new CommandMap("local-extensions", {
  require(parser, name) {
    const pkg = parser.GetArgument(name).trim();
    if (!packages.includes(pkg)) throw new TexError("UnknownPackage", "实时预览未包含宏包 %1，请尝试文档编译。", pkg);
    if (pkg === "physics") parser.configuration.packageData.set("explicit-physics", true);
  },
  div(parser) {
    if (parser.configuration.packageData.has("explicit-physics")) return false;
    parser.Push(parser.create("token", "mo", {}, "÷"));
  },
});
Configuration.create("local-extensions", { handler: { macro: ["local-extensions"] } });
const adaptor = liteAdaptor();
RegisterHTMLHandler(adaptor);
const visitor = new SerializedMmlVisitor();
const output = new SVG({ fontCache: "none", linebreaks: { inline: false } });

// esbuild expands this import into a local map of optional font ranges.
mathjax.asyncLoad = (path) => {
  const file = path.split("/").pop().slice(0, -3);
  return import(`../node_modules/@mathjax/mathjax-newcm-font/mjs/svg/dynamic/${file}.js`);
};

function startDocument() {
  const input = new TeX({
    packages: [...packages, "local-extensions"],
    maxBuffer: 32768,
    formatError(jax, err) {
      const error = new Error(err.message);
      const parser = jax.parseOptions.parsers?.[0];
      if (parser?.string === jax.latex) error.position = parser.i;
      throw error;
    },
  });
  const doc = mathjax.document("", { InputJax: input, OutputJax: output });
  return { doc, input };
}

let current;
self.onmessage = async ({ data: { source, display, reset } }) => {
  try {
    if (reset || !current) current = startDocument();
    const { doc, input } = current;
    const container = await doc.convertPromise(source, { display, em: 16, ex: 8, containerWidth: 960 });
    const svg = adaptor.tags(container, "svg")[0];
    if (!svg) throw new Error("没有可显示的公式");
    const mathml = visitor.visitTree(input.mathNode);
    postMessage({ svg: adaptor.serializeXML(svg), mathml });
  } catch (e) {
    postMessage({ error: String(e.message || e).slice(0, 500), position: e.position });
  }
};
