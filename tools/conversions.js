import { bbcode } from "./bbcode.js";
import { base64ToBytes, bytesToBase64, downloadFile } from "./common.js";

const action = (values, name = "操作") => ["action", name, values];
const directions = [["encode", "编码"], ["decode", "解码"]];
const convert = (op, input, encoder, decoder) => op === "encode" ? encoder(input) : decoder(input);
const utf8 = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });
const pretty = (value) => JSON.stringify(value, null, 2);
const lines = (text) => text.split(/\r\n|\r|\n/);
const options = (values) => values.map((value) => [value, value]);
const docs = () => import("./vendor/documents.mjs");
const codecs = () => import("./vendor/misc.mjs");
const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};

function urlCodec(value, { action: op, kind }) {
  if (kind === "form") {
    const encode = (input) => new URLSearchParams([["", input]]).toString().slice(1);
    return convert(op, value, encode, (input) => decodeURIComponent(input.replace(/\+/g, " ")));
  }
  return kind === "full" ? convert(op, value, encodeURI, decodeURI)
    : convert(op, value, encodeURIComponent, decodeURIComponent);
}

function unicodeCodec(value, { action: op, kind }) {
  const toHex = (number, width) => number.toString(16).padStart(width, "0");
  if (op === "encode") {
    if (kind === "escape") {
      return value.split("").map((char) => {
        const code = char.charCodeAt(0);
        if (/^[\w@*+./-]$/.test(char)) return char;
        return code < 256 ? "%" + toHex(code, 2) : "%u" + toHex(code, 4);
      }).join("");
    }
    if (kind === "ascii") return value.replace(/[^\x00-\x7f]/g, (c) => "\\u" + toHex(c.charCodeAt(0), 4));
    return Array.from(value, (c) => {
      const point = c.codePointAt(0);
      return point > 0xffff ? "\\u{" + toHex(point, 4) + "}" : "\\u" + toHex(point, 4);
    }).join("");
  }
  const matcher = kind === "escape" ? /%u([\da-f]{4})|%([\da-f]{2})/gi
    : /\\u\{([\da-f]{1,6})\}|\\u([\da-f]{4})|\\x([\da-f]{2})/gi;
  return value.replace(matcher, (_, first, second, third) => String.fromCodePoint(parseInt(first || second || third, 16)));
}

const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const morseAlphabet = ".- -... -.-. -.. . ..-. --. .... .. .--- -.- .-.. -- -. --- .--. --.- .-. ... - ..- ...- .-- -..- -.-- --.. ----- .---- ..--- ...-- ....- ..... -.... --... ---.. ----.".split(" ");

function morse(value, { action: op }) {
  if (op === "encode") {
    assert(/^[a-z0-9\s]*$/i.test(value), "摩斯电码转换支持 A–Z 和数字。");
    return value.trim().toUpperCase().split(/\s+/).map((word) =>
      Array.from(word, (letter) => morseAlphabet[alphabet.indexOf(letter)]).join(" ")
    ).join(" / ");
  }
  return value.trim().split(/\s*\/\s*/).map((word) => word.split(/\s+/).filter(Boolean).map((code) => {
    assert(morseAlphabet.includes(code), `未知的摩斯码 ${code}`);
    return alphabet[morseAlphabet.indexOf(code)];
  }).join("")).join(" ");
}

function radix(value, { from, to }) {
  const digits = "0123456789abcdefghijklmnopqrstuvwxyz";
  const base = BigInt(from);
  const match = /^([+-]?)([0-9a-f]+)$/i.exec(value.trim().replace(/^([+-]?)0[xob]/i, (token, sign) => {
    const expected = { 16: "x", 8: "o", 2: "b" }[from];
    return token.toLowerCase().endsWith(expected ?? "\0") ? sign : token;
  }));
  assert(match && match[2].length <= 10000, "请输入所选进制下的有效整数，最多 10000 位。");
  let number = 0n;
  for (const digit of match[2].toLowerCase()) {
    const place = digits.indexOf(digit);
    assert(place < Number(base), "输入中包含所选进制不支持的数字。");
    number = number * base + BigInt(place);
  }
  return ((match[1] === "-" ? -1n : 1n) * number).toString(Number(to));
}

function jsonQuery(value, { action: op }) {
  if (op === "decode") {
    const source = value.trim();
    const pairs = new URLSearchParams(source.includes("://") ? new URL(source).search : source);
    const result = Object.create(null);
    for (const [key, entry] of pairs) {
      result[key] = key in result ? [result[key]].flat().concat(entry) : entry;
    }
    return pretty(result);
  }
  const object = JSON.parse(value);
  assert(object && typeof object === "object" && !Array.isArray(object), "请输入 JSON 对象。");
  const params = new URLSearchParams();
  for (const [key, values] of Object.entries(object)) {
    for (const entry of Array.isArray(values) ? values : [values]) {
      params.append(key, typeof entry === "object" ? JSON.stringify(entry) : String(entry));
    }
  }
  return params.toString();
}

function xmlToObject(node) {
  if (node.nodeType === 7) return { type: 7, target: node.target, value: node.nodeValue };
  if (node.nodeType !== 1) return { type: node.nodeType, value: node.nodeValue };
  return {
    name: node.tagName,
    attributes: Object.fromEntries(Array.from(node.attributes, (item) => [item.name, item.value])),
    children: Array.from(node.childNodes, xmlToObject),
  };
}

function parseXml(value) {
  assert(!/<!DOCTYPE/i.test(value), "请移除 DOCTYPE 后再处理 XML。");
  const xml = new DOMParser().parseFromString(value, "application/xml");
  // Chromium and WebKit insert the error in XHTML, Firefox uses its own namespace.
  const error = xml.getElementsByTagNameNS("http://www.mozilla.org/newlayout/xml/parsererror.xml", "parsererror")[0]
    || xml.getElementsByTagNameNS("http://www.w3.org/1999/xhtml", "parsererror")[0];
  assert(!error, error?.textContent.trim() || "XML 格式无效。");
  return xml;
}

function generateXml(node) {
  const encode = (text) => String(text).replace(/[&<>"']/g, (char) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[char]);
  if (node.type === 3) return encode(node.value);
  if (node.type === 4) return "<![CDATA[" + node.value + "]]>";
  if (node.type === 8) return "<!--" + node.value + "-->";
  if (node.type === 7) {
    assert(/^[\p{L}_:][\p{L}\p{N}_.:-]*$/u.test(node.target), "XML 指令目标无效。");
    return `<?${node.target} ${node.value}?>`;
  }
  const name = /^[\p{L}_:][\p{L}\p{N}_.:-]*$/u;
  assert(node && typeof node.name === "string" && name.test(node.name), "请使用 XML 转 JSON 生成的树结构。");
  const attributes = Object.entries(node.attributes || {}).map(([key, value]) => {
    assert(name.test(key), "XML 属性名无效。");
    return ` ${key}="${encode(value)}"`;
  }).join("");
  const content = (node.children || []).map(generateXml).join("");
  return content ? `<${node.name}${attributes}>${content}</${node.name}>` : `<${node.name}${attributes}/>`;
}

async function table(value, { action: op, delimiter }) {
  const { Papa } = await docs();
  const separator = delimiter === "tsv" ? "\t" : ",";
  if (op === "decode") {
    const rows = JSON.parse(value);
    assert(Array.isArray(rows) && rows.every((row) => row && typeof row === "object"), "请输入对象或数组构成的 JSON 数组。");
    const data = rows.every(Array.isArray) ? rows : {
      fields: [...new Set(rows.flatMap(Object.keys))],
      data: rows,
    };
    return { text: Papa.unparse(data, { delimiter: separator }), filename: "结果." + delimiter };
  }
  const result = Papa.parse(value, { delimiter: separator, header: true, skipEmptyLines: "greedy" });
  assert(!result.errors.length, result.errors[0]?.message);
  return { text: pretty(result.data), filename: "结果.json" };
}

function jsonTypes(value) {
  function infer(node, depth = 0) {
    assert(depth < 40, "JSON 嵌套过深。");
    if (node === null) return "null";
    if (Array.isArray(node)) {
      const types = [...new Set(node.map((value) => infer(value, depth + 1)))];
      return types.length ? `Array<${types.join(" | ")}>` : "unknown[]";
    }
    if (typeof node === "object") {
      const indent = "  ".repeat(depth);
      return "{\n" + Object.entries(node).map(([key, value]) =>
        `${indent}  ${JSON.stringify(key)}: ${infer(value, depth + 1)}`).join("\n") + `\n${indent}}`;
    }
    return typeof node;
  }
  return "export type Root = " + infer(JSON.parse(value)) + ";";
}

function regexWorker(value, settings) {
  const worker = new Worker(new URL("./regex-worker.js", import.meta.url), { type: "module" });
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      worker.terminate();
      reject(new Error("匹配超时，请简化表达式或减少输入。"));
    }, 2000);
    const finish = (callback) => (event) => {
      clearTimeout(timeout);
      worker.terminate();
      callback(event);
    };
    worker.onmessage = finish(({ data }) => data.error ? reject(new Error(data.error)) : resolve(data.text));
    worker.onerror = finish(() => reject(new Error("无法运行表达式。")));
    worker.postMessage({ value, ...settings });
  });
}

function colors(value) {
  const text = value.trim();
  let rgb;
  if (/^#?(?:[\da-f]{3}|[\da-f]{6})$/i.test(text)) {
    const hex = text.replace(/^#/, "");
    rgb = (hex.length === 3 ? [...hex].map((part) => part.repeat(2)).join("") : hex)
      .match(/../g).map((part) => parseInt(part, 16));
  } else {
    const match = /^(rgb|hsl)\(\s*([-\d.]+)\s*,\s*([-\d.]+)%?\s*,\s*([-\d.]+)%?\s*\)$/i.exec(text);
    assert(match, "请输入 #RRGGBB、rgb(0, 0, 0) 或 hsl(0, 0%, 0%)。");
    const [a, b, c] = match.slice(2).map(Number);
    if (match[1].toLowerCase() === "rgb") {
      assert([a, b, c].every((n) => n >= 0 && n <= 255), "RGB 通道范围为 0–255。");
      rgb = [a, b, c].map(Math.round);
    } else {
      assert(Number.isFinite(a) && b >= 0 && b <= 100 && c >= 0 && c <= 100, "HSL 饱和度和亮度范围为 0–100%。");
      const l = c / 100;
      const amplitude = b / 100 * Math.min(l, 1 - l);
      const hue = ((a % 360) + 360) % 360;
      rgb = [0, 8, 4].map((offset) => {
        const k = (offset + hue / 30) % 12;
        return Math.round(255 * (l - amplitude * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
      });
    }
  }
  const [r, g, b] = rgb.map((part) => part / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  const light = (max + min) / 2;
  const saturation = delta ? delta / (1 - Math.abs(2 * light - 1)) : 0;
  const hue = delta ? (max === r ? (g - b) / delta : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4) : 0;
  const hex = "#" + rgb.map((part) => part.toString(16).padStart(2, "0")).join("");
  const preview = document.createElement("div");
  preview.style.backgroundColor = hex;
  preview.style.height = "90px";
  preview.setAttribute("aria-label", "颜色预览 " + hex);
  return {
    text: `${hex}\nrgb(${rgb.join(", ")})\nhsl(${Math.round((hue * 60 + 360) % 360)}, ${Math.round(saturation * 100)}%, ${Math.round(light * 100)}%)`,
    preview,
  };
}

function subnet(value) {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/.exec(value.trim());
  assert(match, "请输入 IPv4/CIDR，例如 192.168.1.3/24。");
  const [, ...numbers] = match.map(Number);
  const prefix = numbers.pop();
  assert(prefix <= 32 && numbers.every((n) => n <= 255), "IP 或 CIDR 前缀无效。");
  const address = numbers.reduce((result, part) => result * 256 + part, 0);
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  const network = (address & mask) >>> 0;
  const total = 2 ** (32 - prefix);
  const last = network + total - 1;
  const ip = (n) => [24, 16, 8, 0].map((shift) => (n >>> shift) & 255).join(".");
  return [`网段 ${ip(network)}/${prefix}`, `掩码 ${ip(mask)}`, prefix < 31 ? `广播 ${ip(last)}` : "广播 —",
    `地址范围 ${ip(network + (prefix < 31 ? 1 : 0))} – ${ip(last - (prefix < 31 ? 1 : 0))}`,
    `可用地址 ${prefix < 31 ? total - 2 : total}`].join("\n");
}

function password(_, { length, count, alphabet }) {
  assert(/^\d+$/.test(length) && Number(length) >= 8 && Number(length) <= 256, "长度范围为 8–256。");
  assert(/^\d+$/.test(count) && Number(count) >= 1 && Number(count) <= 30, "生成数量范围为 1–30。");
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
  const chars = letters + "0123456789" + (alphabet === "full" ? "!@#$%^&*()-_=+[]{};:,.?" : "");
  const range = 256 - 256 % chars.length;
  const values = new Uint8Array(512);
  let cursor = values.length;
  return Array.from({ length: Number(count) }, () => {
    let result = "";
    while (result.length < length) {
      if (cursor === values.length) {
        crypto.getRandomValues(values);
        cursor = 0;
      }
      const next = values[cursor++];
      if (next < range) result += chars[next % chars.length];
    }
    return result;
  }).join("\n");
}

function calculate(expression) {
  const tokens = expression.match(/(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?|[()+*/%^\-]/gi) || [];
  assert(tokens.length <= 200 && tokens.join("") === expression.replace(/\s/g, ""), "请输入有效的四则表达式。");
  const precedence = { "+": 1, "-": 1, "*": 2, "/": 2, "%": 2, "^": 3 };
  const operations = { "+": (a, b) => a + b, "-": (a, b) => a - b, "*": (a, b) => a * b,
    "/": (a, b) => a / b, "%": (a, b) => a % b, "^": (a, b) => a ** b };
  let cursor = 0;
  function expr(priority = 0) {
    const token = tokens[cursor++];
    let value;
    if (token === "(") {
      value = expr();
      assert(tokens[cursor++] === ")", "括号缺少配对。");
    } else if (token === "+" || token === "-") {
      value = (token === "-" ? -1 : 1) * expr(3);
    } else {
      assert(token !== undefined && Number.isFinite(Number(token)), "表达式缺少有效数字。");
      value = Number(token);
    }
    let operator = tokens[cursor];
    while (Object.hasOwn(precedence, operator) && precedence[operator] >= priority) {
      cursor++;
      const level = precedence[operator];
      value = operations[operator](value, expr(level + (operator === "^" ? 0 : 1)));
      operator = tokens[cursor];
    }
    return value;
  }
  const result = expr();
  assert(cursor === tokens.length && Number.isFinite(result), "表达式不完整，或结果超出数值范围。");
  return String(result);
}

const units = {
  length: { mm: .001, cm: .01, m: 1, km: 1000, in: .0254, ft: .3048, mi: 1609.344 },
  area: { "cm²": .0001, "m²": 1, "km²": 1e6, "公顷": 1e4, "亩": 2000 / 3 },
  volume: { mL: .001, L: 1, "m³": 1000, gal: 3.785411784 },
  mass: { mg: .000001, g: .001, kg: 1, t: 1000, lb: .45359237 },
  data: { B: 1, KB: 1000, MB: 1e6, GB: 1e9, KiB: 1024, MiB: 1024 ** 2, GiB: 1024 ** 3 },
  time: { ms: .001, s: 1, min: 60, h: 3600, day: 86400 },
};

function unitConvert(value, { action: op, group, from, to }) {
  if (op === "expression") return calculate(value);
  const number = Number(value.trim());
  const source = from.trim();
  const target = to.trim();
  assert(value.trim() && Number.isFinite(number), "请输入有效数字。");
  if (group === "temperature") {
    const fromCelsius = { C: (n) => n, F: (n) => n * 9 / 5 + 32, K: (n) => n + 273.15 };
    const toCelsius = { C: number, F: (number - 32) * 5 / 9, K: number - 273.15 };
    assert(Object.hasOwn(toCelsius, source) && Object.hasOwn(fromCelsius, target), "温度单位请输入 C、F 或 K。");
    return `${fromCelsius[target](toCelsius[source])} ${target}`;
  }
  const table = units[group];
  assert(Object.hasOwn(table, source) && Object.hasOwn(table, target), `可用单位 ${Object.keys(table).join("、")}`);
  return `${number * table[source] / table[target]} ${target}`;
}

function htmlInspect(text) {
  const template = document.createElement("template");
  template.innerHTML = text;
  const root = template.content;
  const content = (name) => root.querySelector(`meta[name="${name}" i]`)?.getAttribute("content") ?? "";
  return pretty({
    title: root.querySelector("title")?.textContent ?? "",
    description: content("description"),
    keywords: content("keywords"),
    robots: content("robots"),
    canonical: root.querySelector('link[rel~="canonical" i]')?.getAttribute("href") ?? "",
    headings: Array.from(root.querySelectorAll("h1,h2,h3,h4,h5,h6"), (el) => ({ tag: el.tagName, text: el.textContent.trim() })),
    links: Array.from(root.querySelectorAll("a[href]"), (el) => ({ text: el.textContent.trim(), href: el.getAttribute("href") })),
    images: Array.from(root.querySelectorAll("img"), (el) => ({ src: el.getAttribute("src"), alt: el.getAttribute("alt") })),
  });
}

function framedHtml(html, allowScripts = false) {
  const frame = document.createElement("iframe");
  frame.className = "preview-frame";
  frame.title = "本地代码预览";
  frame.setAttribute("sandbox", allowScripts ? "allow-scripts" : "");
  const script = allowScripts ? " 'unsafe-inline'" : " 'none'";
  const csp = `default-src 'none'; img-src data: blob:; media-src data: blob:; style-src 'unsafe-inline'; script-src${script}; connect-src 'none'; base-uri 'none'; form-action 'none'`;
  frame.srcdoc = `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}">${html}`;
  return frame;
}

export { framedHtml };

export const tools = {
  "url-encode": {
    fields: [action(directions), ["kind", "范围", [["part", "URL 参数"], ["full", "完整 URL"], ["form", "表单编码 (+ 空格)"]]]],
    example: "中文 空格 & 符号",
    run: urlCodec,
  },
  base64: {
    fields: [action(directions), ["variant", "格式", [["standard", "标准 Base64"], ["url", "Base64URL"]]]],
    run: (value, { action: op, variant }) => {
      if (op === "decode") return decoder.decode(base64ToBytes(value));
      const base64 = bytesToBase64(utf8.encode(value));
      return variant === "url" ? base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") : base64;
    },
  },
  unicode: {
    fields: [action(directions), ["kind", "格式", [["unicode", "Unicode 码点"], ["ascii", "ASCII / JavaScript"], ["escape", "Escape %u"]]]],
    run: unicodeCodec,
  },
  hex: {
    fields: [action(directions)],
    run: (value, { action: op }) => {
      if (op === "encode") return Array.from(utf8.encode(value), (byte) => byte.toString(16).padStart(2, "0")).join(" ");
      const hex = value.trim().replace(/0x/gi, "").replace(/[\s,:-]+/g, "");
      assert(/^(?:[a-f0-9]{2})*$/i.test(hex), "请输入成对的十六进制字节。");
      return decoder.decode(Uint8Array.from(hex.match(/../g) || [], (byte) => parseInt(byte, 16)));
    },
  },
  "html-entities": {
    fields: [action(directions)],
    run: async (value, { action: op }) => {
      const { he } = await docs();
      return op === "encode" ? he.encode(value, { useNamedReferences: true }) : he.decode(value);
    },
  },
  "html-bbcode": {
    fields: [action([["bbcode", "HTML → BBCode"], ["html", "BBCode → HTML"]])],
    run: bbcode,
  },
  morse: { fields: [action(directions)], run: morse },
  punycode: {
    fields: [action([["encode", "Unicode → ASCII"], ["decode", "ASCII → Unicode"]])],
    example: "例子.中国",
    run: async (value, { action: op }) => {
      const { punycode } = await codecs();
      return lines(value).map((domain) => {
        const name = domain.trim();
        if (!name) return "";
        assert(!/[\s/:@]/.test(name), "请输入域名，例如 例子.中国。");
        return op === "encode" ? new URL("https://" + name).hostname : punycode.toUnicode(name);
      }).join("\n");
    },
  },
  radix: { fields: [["from", "原进制", options(["10", "2", "8", "16"])], ["to", "目标进制", options(["16", "2", "8", "10"])]], run: radix },
  json: {
    fields: [action([["pretty", "格式化及校验"], ["min", "压缩"], ["quote", "字符串转义"], ["unquote", "还原字符串"]])],
    filename: "结果.json",
    run: (value, { action: op }) => {
      if (op === "quote") return JSON.stringify(value);
      const json = JSON.parse(value);
      if (op === "unquote") {
        assert(typeof json === "string", "请输入包含双引号的 JSON 字符串。");
        return { text: json, filename: "结果.txt" };
      }
      return op === "min" ? JSON.stringify(json) : pretty(json);
    },
  },
  "json-query": { fields: [action([["encode", "JSON → 查询参数"], ["decode", "查询参数 → JSON"]])], run: jsonQuery },
  xml: {
    fields: [action([["format", "格式化 XML"], ["encode", "XML → JSON"], ["decode", "JSON → XML"]])],
    run: (value, { action: op }) => {
      if (op === "decode") {
        const text = generateXml(JSON.parse(value));
        parseXml(text);
        return { text, filename: "结果.xml" };
      }
      const xml = parseXml(value);
      if (op === "encode") return { text: pretty(xmlToObject(xml.documentElement)), filename: "结果.json" };
      function indent(node, depth = 0) {
        if (node.getAttribute("xml:space") === "preserve") return;
        const children = Array.from(node.childNodes);
        if (children.some((child) => child.nodeType === 4 || (child.nodeType === 3 && child.textContent.trim()))) return;
        const content = children.filter((child) => child.nodeType !== 3);
        if (!content.length) return;
        for (const child of children) if (child.nodeType === 3) child.remove();
        for (const child of content) {
          if (child.nodeType === 1) indent(child, depth + 1);
          child.before("\n" + "  ".repeat(depth + 1));
        }
        node.append("\n" + "  ".repeat(depth));
      }
      indent(xml.documentElement);
      return { text: new XMLSerializer().serializeToString(xml), filename: "结果.xml" };
    },
  },
  yaml: {
    fields: [action([["encode", "YAML → JSON"], ["decode", "JSON → YAML"], ["format", "格式化 YAML"]])],
    run: async (value, { action: op }) => {
      const { load, dump } = await docs();
      const result = op === "decode" ? JSON.parse(value) : load(value);
      assert(result !== undefined, "请输入 YAML 或 JSON。");
      return op === "encode" ? { text: pretty(result), filename: "结果.json" }
        : { text: dump(result, { lineWidth: 100 }), filename: "结果.yaml" };
    },
  },
  csv: {
    fields: [action([["encode", "表格 → JSON"], ["decode", "JSON → 表格"]]), ["delimiter", "分隔符", [["csv", "逗号 CSV"], ["tsv", "制表符 TSV"]]]],
    run: table,
  },
  "json-types": { filename: "root.d.ts", run: jsonTypes },
  "code-format": {
    fields: [action([["format", "格式化"], ["min", "压缩"], ["html-js", "HTML → JavaScript 字符串"]]), ["language", "语言", options(["HTML", "CSS", "JavaScript"])]],
    run: async (value, { action: op, language }) => {
      if (op === "html-js") return `const html = ${JSON.stringify(value).replace(/</g, "\\u003c")};`;
      const format = (language === "JavaScript" ? "js" : language.toLowerCase());
      const code = await import("./vendor/code.mjs");
      if (op === "format") return { text: code.beautify[format](value, { indent_size: 2 }), filename: `结果.${format}` };
      if (format === "js") return { text: (await code.minifyJS(value, { mangle: false, compress: false })).code, filename: "结果.min.js" };
      if (format === "html") return { text: await code.minifyHTML(value, { collapseWhitespace: true, removeComments: true, conservativeCollapse: true }), filename: "结果.min.html" };
      const wrapped = await code.minifyHTML(`<style>${value}</style>`, { minifyCSS: true });
      assert(/^<style>[\s\S]*<\/style>$/.test(wrapped), "请输入有效的 CSS。");
      return { text: wrapped.slice(7, -8), filename: "结果.min.css" };
    },
  },
  sql: {
    fields: [["language", "SQL 方言", options(["sql", "mysql", "postgresql", "sqlite", "tsql", "bigquery"]) ]],
    filename: "结果.sql",
    run: async (value, { language }) => (await import("./vendor/code.mjs")).formatSQL(value, { language, tabWidth: 2, keywordCase: "upper" }),
  },
  markdown: {
    filename: "结果.html",
    example: "# 公式笔记\n\n行内公式 $E=mc^2$\n\n$$\\int_0^1 x^2\\,dx = \\frac{1}{3}$$",
    preview(html) {
      // Sandboxed frames don't consistently inherit the parent color scheme.
      const palette = getComputedStyle(document.documentElement);
      const ink = palette.getPropertyValue("--ink");
      const paper = palette.getPropertyValue("--paper");
      const link = palette.getPropertyValue("--deep");
      return framedHtml(`<style>body{color:${ink};background:${paper}}a{color:${link}}</style>${html}`);
    },
    run: async (value, options, files, isCurrent) => {
      const { marked, Marked } = await docs();
      if (!/\$|\\[([]/.test(value)) return marked(value);
      const { markdownWithMath } = await import("./markdown-math.js");
      return markdownWithMath(value, Marked, isCurrent);
    },
  },
  regex: {
    fields: [action([["match", "匹配提取"], ["replace", "替换"], ["code", "生成 JavaScript"]]), ["pattern", "表达式", "text", "\\w+"], ["flags", "标记", "text", "g"], ["replacement", "替换内容", "text"]],
    run: regexWorker,
  },
  "text-count": {
    run: (value) => {
      const words = value.match(/[\p{Script=Latin}\d]+(?:['’][\p{Script=Latin}\d]+)*/gu) || [];
      return [`字符（含空白） ${[...value].length}`, `字符（去空白） ${[...value.replace(/\s/g, "")].length}`,
        `汉字 ${(value.match(/\p{Script=Han}/gu) || []).length}`, `拉丁字母词及数字串 ${words.length}`,
        `行数 ${value ? lines(value).length : 0}`, `UTF-8 字节 ${utf8.encode(value).length}`].join("\n");
    },
  },
  "text-clean": {
    fields: [action([["unique", "逐行去重"], ["sort", "排序"], ["trim", "清理空行和首尾空格"], ["half", "转半角"], ["full", "转全角"]])],
    run: (value, { action: op }) => {
      if (op === "unique") return [...new Set(lines(value))].join("\n");
      if (op === "sort") return lines(value).sort((a, b) => a.localeCompare(b, "zh-CN", { numeric: true })).join("\n");
      if (op === "trim") return lines(value).map((line) => line.trim()).filter(Boolean).join("\n");
      if (op === "half") return value.replace(/[！-～　]/g, (char) => char === "　" ? " " : String.fromCharCode(char.charCodeAt(0) - 0xfee0));
      return value.replace(/[ -~]/g, (char) => char === " " ? "　" : String.fromCharCode(char.charCodeAt(0) + 0xfee0));
    },
  },
  case: {
    fields: [action([["upper", "大写"], ["lower", "小写"], ["title", "首字母大写"], ["camel", "驼峰"], ["snake", "下划线"]])],
    run: (value, { action: op }) => {
      if (op === "upper") return value.toUpperCase();
      if (op === "lower") return value.toLowerCase();
      if (op === "title") return value.toLowerCase().replace(/(^|[^\p{L}\d])\p{L}/gu, (char) => char.toUpperCase());
      const words = value.replace(/([a-z\d])([A-Z])/g, "$1 $2").toLowerCase().match(/[\p{L}\d]+/gu) || [];
      return op === "snake" ? words.join("_") : words.map((word, index) => index ? word[0].toUpperCase() + word.slice(1) : word).join("");
    },
  },
  chinese: {
    fields: [action([["pinyin", "汉语拼音"], ["cn", "转简体"], ["tw", "转繁体（台湾）"], ["hk", "转繁体（香港）"]])],
    run: async (value, { action: op }) => {
      const { pinyin, Converter } = await import("./vendor/chinese.mjs");
      return op === "pinyin" ? pinyin(value, { toneType: "symbol" }) : Converter({ from: op === "cn" ? "t" : "cn", to: op })(value);
    },
  },
  timestamp: {
    fields: [action([["read", "时间戳 → 日期"], ["write", "日期 → 时间戳"], ["now", "当前时间"]]), ["unit", "时间戳单位", [["seconds", "秒"], ["milliseconds", "毫秒"]]]],
    example: "2026-12-27T12:00:00+08:00 或 1798344000",
    run: (value, { action: op, unit }) => {
      const input = value.trim();
      if (op === "read") assert(/^-?\d+(?:\.\d+)?$/.test(input), "请输入数字时间戳。");
      if (op === "write") assert(/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})?)?$/.test(input), "请输入 ISO 日期，例如 2026-12-27T12:00:00+08:00。");
      const date = op === "now" ? new Date() : op === "read"
        ? new Date(Number(input) * (unit === "seconds" ? 1000 : 1))
        : new Date(input.length === 10 ? input + "T00:00:00" : input);
      assert(Number.isFinite(date.getTime()), "时间超出可转换范围。");
      if (op === "write") assert(new Date(input.slice(0, 10) + "T00:00:00Z").toISOString().slice(0, 10) === input.slice(0, 10), "日期不存在。");
      return `UTC ${date.toISOString()}\n本地时间 ${date.toLocaleString()}\n秒 ${Math.floor(date.getTime() / 1000)}\n毫秒 ${date.getTime()}`;
    },
  },
  qrcode: {
    fields: [["ecc", "纠错等级", options(["M", "L", "Q", "H"])]],
    run: async (value, { ecc }) => {
      assert(value.trim() && utf8.encode(value).length < 2960, "请输入适合二维码长度的内容。");
      const { qrcode } = await codecs();
      qrcode.stringToBytes = (text) => Array.from(utf8.encode(text));
      const qr = qrcode(0, ecc);
      try {
        qr.addData(value, "Byte");
        qr.make();
      } catch {
        throw new Error("内容过长，请缩短内容或降低纠错等级。");
      }
      const count = qr.getModuleCount();
      const size = 6;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = (count + 8) * size;
      canvas.setAttribute("aria-label", "二维码预览");
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#000";
      for (let y = 0; y < count; y++) for (let x = 0; x < count; x++) {
        if (qr.isDark(y, x)) ctx.fillRect((x + 4) * size, (y + 4) * size, size, size);
      }
      const button = document.createElement("button");
      button.type = "button";
      button.className = "button outline";
      button.textContent = "下载二维码 PNG";
      button.onclick = () => canvas.toBlob((blob) => downloadFile(blob, "二维码.png"));
      const preview = document.createElement("div");
      preview.append(canvas, button);
      return { text: value, preview };
    },
  },
  color: { example: "#184b39", run: colors },
  robots: {
    fields: [["agent", "User-agent", "text", "*"], ["sitemap", "Sitemap 地址", "text"]],
    example: "Disallow: /admin/\nAllow: /",
    filename: "robots.txt",
    run: (value, { agent, sitemap }) => {
      assert(/^[\w*-]+$/.test(agent), "User-agent 只能包含字母、数字、连字符、下划线或星号。");
      const rules = lines(value).map((line) => line.trim()).filter(Boolean);
      assert(rules.every((rule) => /^(?:Allow|Disallow):\s*(?:\/\S*)?$/i.test(rule) || rule.startsWith("#")), "每行输入 Allow: /路径、Disallow: /路径或注释。");
      if (sitemap) assert(/^https?:\/\/\S+$/i.test(sitemap), "Sitemap 必须是完整 HTTP(S) 地址。");
      return [`User-agent: ${agent}`, ...(rules.length ? rules : ["Disallow:"]), ...(sitemap ? ["", `Sitemap: ${sitemap}`] : [])].join("\n") + "\n";
    },
  },
  "html-inspect": { example: "<title>网页标题</title>\n<meta name=\"description\" content=\"网页说明\">", run: htmlInspect },
  "keyword-density": {
    fields: [["term", "关键词（用逗号分隔）", "text"]],
    run: (value, { term }) => {
      const text = value.toLowerCase();
      const segments = new Intl.Segmenter("zh-CN", { granularity: "word" }).segment(text);
      const wordCount = new Map();
      let total = 0;
      for (const item of segments) {
        // Some ICU builds mark CJK words as non-word segments.
        if (!item.isWordLike && !/[\p{L}\p{N}]/u.test(item.segment)) continue;
        wordCount.set(item.segment, (wordCount.get(item.segment) || 0) + 1);
        total++;
      }
      const entries = term.split(/[,，]/).map((keyword) => keyword.trim().toLowerCase()).filter(Boolean);
      const percentage = (n) => total ? `${(100 * n / total).toFixed(2)}%` : "0%";
      return [`分词总数 ${total}`, ...entries.map((keyword) => {
        const count = text.split(keyword).length - 1;
        return `${keyword}\t出现 ${count} 次\t${percentage(count)}（次数 / 分词总数）`;
      }), "高频词", ...[...wordCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([word, count]) => `${word}\t${count}\t${percentage(count)}`)].join("\n");
    },
  },
  "user-agent": {
    initial: navigator.userAgent,
    run: (value) => {
      const ua = value.trim();
      const patterns = [["Edge", /Edg(?:e|A|iOS)?\/([\d.]+)/], ["Opera", /OPR\/([\d.]+)/], ["Samsung Internet", /SamsungBrowser\/([\d.]+)/],
        ["Firefox", /(?:Firefox|FxiOS)\/([\d.]+)/], ["Chrome", /(?:Chrome|CriOS)\/([\d.]+)/], ["Safari", /Version\/([\d.]+).*Safari/]];
      const match = patterns.find(([, re]) => re.test(ua));
      const os = /Android/.test(ua) ? "Android" : /iPhone|iPad|iPod/.test(ua) ? "iOS/iPadOS" : /Windows/.test(ua) ? "Windows" : /Macintosh/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "未知";
      return `浏览器 ${match ? `${match[0]} ${match[1].exec(ua)[1]}` : "未知"}\n系统 ${os}\n移动标识 ${/Mobile|Android|iP(?:hone|ad|od)/.test(ua) ? "有" : "无"}\n\n${ua}`;
    },
  },
  subnet: { example: "192.168.1.3/24", run: subnet },
  password: {
    fields: [["length", "长度", "number", 20], ["count", "数量", "number", 3], ["alphabet", "字符", [["full", "字母、数字和符号"], ["basic", "字母和数字"]]]],
    input: false, file: false, run: password,
  },
  hash: {
    fields: [["algorithm", "算法", options(["SHA-256", "SHA-384", "SHA-512"])]],
    file: "binary",
    run: async (value, { algorithm }, file) => {
      assert(!file || file.size <= 100_000_000, "文件最多 100 MB。");
      const digest = await crypto.subtle.digest(algorithm, file ? await file.arrayBuffer() : utf8.encode(value));
      return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
    },
  },
  uuid: {
    fields: [["count", "生成数量", "number", 5]],
    input: false, file: false,
    run: (_, { count }) => {
      assert(/^\d+$/.test(count) && +count >= 1 && +count <= 500, "生成数量范围为 1–500。");
      return Array.from({ length: Number(count) }, () => crypto.randomUUID()).join("\n");
    },
  },
  calculator: {
    fields: [action([["expression", "表达式"], ["convert", "单位换算"]]), ["group", "类别", [["length", "长度"], ["area", "面积"], ["volume", "体积"], ["mass", "质量"], ["data", "数据容量"], ["time", "时间"], ["temperature", "温度"]]], ["from", "原单位", "text", "km"], ["to", "目标单位", "text", "m"]],
    example: "(2 + 3) * 4 或输入一个数字换算单位",
    run: unitConvert,
  },
};
