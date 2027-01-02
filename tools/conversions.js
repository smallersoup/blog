import { en, t } from "./locale.js";
import { bbcode } from "./bbcode.js";
import { base64ToBytes, bytesToBase64, downloadFile } from "./common.js";

const action = (values, name = t("操作", "Action")) => ["action", name, values];
const directions = [["encode", t("编码", "Encode")], ["decode", t("解码", "Decode")]];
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
    assert(/^[a-z0-9\s]*$/i.test(value), t("摩斯电码转换支持 A–Z 和数字。", "Morse code supports A–Z and digits only."));
    return value.trim().toUpperCase().split(/\s+/).map((word) =>
      Array.from(word, (letter) => morseAlphabet[alphabet.indexOf(letter)]).join(" ")
    ).join(" / ");
  }
  return value.trim().split(/\s*\/\s*/).map((word) => word.split(/\s+/).filter(Boolean).map((code) => {
    assert(morseAlphabet.includes(code), t("未知的摩斯码 {1}", "Unknown Morse code sequence {1}", code));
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
  assert(match && match[2].length <= 10000, t("请输入所选进制下的有效整数，最多 10000 位。", "Enter an integer of up to 10,000 digits in the selected base."));
  let number = 0n;
  for (const digit of match[2].toLowerCase()) {
    const place = digits.indexOf(digit);
    assert(place < Number(base), t("输入中包含所选进制不支持的数字。", "A digit is outside the selected base."));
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
  assert(object && typeof object === "object" && !Array.isArray(object), t("请输入 JSON 对象。", "Enter a JSON object."));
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
  assert(!/<!DOCTYPE/i.test(value), t("请移除 DOCTYPE 后再处理 XML。", "Remove the DOCTYPE declaration before processing XML."));
  const xml = new DOMParser().parseFromString(value, "application/xml");
  // Chromium and WebKit insert the error in XHTML, Firefox uses its own namespace.
  const error = xml.getElementsByTagNameNS("http://www.mozilla.org/newlayout/xml/parsererror.xml", "parsererror")[0]
    || xml.getElementsByTagNameNS("http://www.w3.org/1999/xhtml", "parsererror")[0];
  assert(!error, error?.textContent.trim() || t("XML 格式无效。", "Invalid XML."));
  return xml;
}

function generateXml(node) {
  const encode = (text) => String(text).replace(/[&<>"']/g, (char) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[char]);
  if (node.type === 3) return encode(node.value);
  if (node.type === 4) return "<![CDATA[" + node.value + "]]>";
  if (node.type === 8) return "<!--" + node.value + "-->";
  if (node.type === 7) {
    assert(/^[\p{L}_:][\p{L}\p{N}_.:-]*$/u.test(node.target), t("XML 指令目标无效。", "Invalid XML processing instruction target."));
    return `<?${node.target} ${node.value}?>`;
  }
  const name = /^[\p{L}_:][\p{L}\p{N}_.:-]*$/u;
  assert(node && typeof node.name === "string" && name.test(node.name), t("请使用 XML 转 JSON 生成的树结构。", "Use the tree structure produced by XML to JSON."));
  const attributes = Object.entries(node.attributes || {}).map(([key, value]) => {
    assert(name.test(key), t("XML 属性名无效。", "Invalid XML attribute name."));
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
    assert(Array.isArray(rows) && rows.every((row) => row && typeof row === "object"), t("请输入对象或数组构成的 JSON 数组。", "Enter a JSON array of objects or arrays."));
    const data = rows.every(Array.isArray) ? rows : {
      fields: [...new Set(rows.flatMap(Object.keys))],
      data: rows,
    };
    return { text: Papa.unparse(data, { delimiter: separator }), filename: t("结果.", "result.") + delimiter };
  }
  const result = Papa.parse(value, { delimiter: separator, header: true, skipEmptyLines: "greedy" });
  assert(!result.errors.length, result.errors[0]?.message);
  return { text: pretty(result.data), filename: t("结果.json", "result.json") };
}

function jsonTypes(value) {
  function infer(node, depth = 0) {
    assert(depth < 40, t("JSON 嵌套过深。", "JSON nesting is too deep."));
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
      reject(new Error(t("匹配超时，请简化表达式或减少输入。", "Matching timed out. Simplify the expression or shorten the input.")));
    }, 2000);
    const finish = (callback) => (event) => {
      clearTimeout(timeout);
      worker.terminate();
      callback(event);
    };
    worker.onmessage = finish(({ data }) => data.error ? reject(new Error(data.error)) : resolve(data.text));
    worker.onerror = finish(() => reject(new Error(t("无法运行表达式。", "Could not run the regular expression."))));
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
    assert(match, t("请输入 #RRGGBB、rgb(0, 0, 0) 或 hsl(0, 0%, 0%)。", "Enter a color such as #RRGGBB, rgb(0, 0, 0) or hsl(0, 0%, 0%)."));
    const [a, b, c] = match.slice(2).map(Number);
    if (match[1].toLowerCase() === "rgb") {
      assert([a, b, c].every((n) => n >= 0 && n <= 255), t("RGB 通道范围为 0–255。", "RGB channels must be between 0 and 255."));
      rgb = [a, b, c].map(Math.round);
    } else {
      assert(Number.isFinite(a) && b >= 0 && b <= 100 && c >= 0 && c <= 100, t("HSL 饱和度和亮度范围为 0–100%。", "HSL saturation and lightness must be between 0% and 100%."));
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
  preview.setAttribute("aria-label", t("颜色预览 ", "Color preview ") + hex);
  return {
    text: `${hex}\nrgb(${rgb.join(", ")})\nhsl(${Math.round((hue * 60 + 360) % 360)}, ${Math.round(saturation * 100)}%, ${Math.round(light * 100)}%)`,
    preview,
  };
}

function subnet(value) {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/.exec(value.trim());
  assert(match, t("请输入 IPv4/CIDR，例如 192.168.1.3/24。", "Enter an IPv4 address with a CIDR prefix, such as 192.168.1.3/24."));
  const [, ...numbers] = match.map(Number);
  const prefix = numbers.pop();
  assert(prefix <= 32 && numbers.every((n) => n <= 255), t("IP 或 CIDR 前缀无效。", "Invalid IP address or CIDR prefix."));
  const address = numbers.reduce((result, part) => result * 256 + part, 0);
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  const network = (address & mask) >>> 0;
  const total = 2 ** (32 - prefix);
  const last = network + total - 1;
  const ip = (n) => [24, 16, 8, 0].map((shift) => (n >>> shift) & 255).join(".");
  return [t("网段 {1}/{2}", "Network {1}/{2}", ip(network), prefix), t("掩码 {1}", "Subnet mask {1}", ip(mask)), prefix < 31 ? t("广播 {1}", "Broadcast {1}", ip(last)) : t("广播 —", "Broadcast —"),
    t("地址范围 {1} – {2}", "Address range {1} – {2}", ip(network + (prefix < 31 ? 1 : 0)), ip(last - (prefix < 31 ? 1 : 0))),
    t("可用地址 {1}", "Usable addresses {1}", prefix < 31 ? total - 2 : total)].join("\n");
}

function password(_, { length, count, alphabet }) {
  assert(/^\d+$/.test(length) && Number(length) >= 8 && Number(length) <= 256, t("长度范围为 8–256。", "Length must be between 8 and 256."));
  assert(/^\d+$/.test(count) && Number(count) >= 1 && Number(count) <= 30, t("生成数量范围为 1–30。", "Generate between 1 and 30 passwords."));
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
  assert(tokens.length <= 200 && tokens.join("") === expression.replace(/\s/g, ""), t("请输入有效的四则表达式。", "Enter a valid arithmetic expression."));
  const precedence = { "+": 1, "-": 1, "*": 2, "/": 2, "%": 2, "^": 3 };
  const operations = { "+": (a, b) => a + b, "-": (a, b) => a - b, "*": (a, b) => a * b,
    "/": (a, b) => a / b, "%": (a, b) => a % b, "^": (a, b) => a ** b };
  let cursor = 0;
  function expr(priority = 0) {
    const token = tokens[cursor++];
    let value;
    if (token === "(") {
      value = expr();
      assert(tokens[cursor++] === ")", t("括号缺少配对。", "Unmatched parentheses."));
    } else if (token === "+" || token === "-") {
      value = (token === "-" ? -1 : 1) * expr(3);
    } else {
      assert(token !== undefined && Number.isFinite(Number(token)), t("表达式缺少有效数字。", "Expected a number."));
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
  assert(cursor === tokens.length && Number.isFinite(result), t("表达式不完整，或结果超出数值范围。", "The expression is incomplete or the result is out of range."));
  return String(result);
}

const units = {
  length: { mm: .001, cm: .01, m: 1, km: 1000, in: .0254, ft: .3048, mi: 1609.344 },
  area: { "cm²": .0001, "m²": 1, "km²": 1e6, [t("公顷", "ha")]: 1e4, [t("亩", "mu")]: 2000 / 3 },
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
  assert(value.trim() && Number.isFinite(number), t("请输入有效数字。", "Enter a valid number."));
  if (group === "temperature") {
    const fromCelsius = { C: (n) => n, F: (n) => n * 9 / 5 + 32, K: (n) => n + 273.15 };
    const toCelsius = { C: number, F: (number - 32) * 5 / 9, K: number - 273.15 };
    assert(Object.hasOwn(toCelsius, source) && Object.hasOwn(fromCelsius, target), t("温度单位请输入 C、F 或 K。", "Use C, F or K for temperature."));
    return `${fromCelsius[target](toCelsius[source])} ${target}`;
  }
  const table = units[group];
  assert(Object.hasOwn(table, source) && Object.hasOwn(table, target), t("可用单位 {1}", "Available units: {1}", Object.keys(table).join(t("、", ", "))));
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
  frame.title = t("本地代码预览", "Local code preview");
  frame.setAttribute("sandbox", allowScripts ? "allow-scripts" : "");
  const script = allowScripts ? " 'unsafe-inline'" : " 'none'";
  const csp = `default-src 'none'; img-src data: blob:; media-src data: blob:; style-src 'unsafe-inline'; script-src${script}; connect-src 'none'; base-uri 'none'; form-action 'none'`;
  frame.srcdoc = `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}">${html}`;
  return frame;
}

export { framedHtml };

export const tools = {
  "url-encode": {
    fields: [action(directions), ["kind", t("范围", "Scope"), [["part", t("URL 参数", "URL component")], ["full", t("完整 URL", "Full URL")], ["form", t("表单编码 (+ 空格)", "Form encoding (+ for spaces)")]]]],
    example: t("中文 空格 & 符号", "Spaces & symbols"),
    run: urlCodec,
  },
  base64: {
    fields: [action(directions), ["variant", t("格式", "Format"), [["standard", t("标准 Base64", "Standard Base64")], ["url", "Base64URL"]]]],
    run: (value, { action: op, variant }) => {
      if (op === "decode") return decoder.decode(base64ToBytes(value));
      const base64 = bytesToBase64(utf8.encode(value));
      return variant === "url" ? base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") : base64;
    },
  },
  unicode: {
    fields: [action(directions), ["kind", t("格式", "Format"), [["unicode", t("Unicode 码点", "Unicode code points")], ["ascii", "ASCII / JavaScript"], ["escape", "Escape %u"]]]],
    run: unicodeCodec,
  },
  hex: {
    fields: [action(directions)],
    run: (value, { action: op }) => {
      if (op === "encode") return Array.from(utf8.encode(value), (byte) => byte.toString(16).padStart(2, "0")).join(" ");
      const hex = value.trim().replace(/0x/gi, "").replace(/[\s,:-]+/g, "");
      assert(/^(?:[a-f0-9]{2})*$/i.test(hex), t("请输入成对的十六进制字节。", "Enter hexadecimal bytes in pairs."));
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
    example: t("例子.中国", "bücher.example"),
    run: async (value, { action: op }) => {
      const { punycode } = await codecs();
      return lines(value).map((domain) => {
        const name = domain.trim();
        if (!name) return "";
        assert(!/[\s/:@]/.test(name), t("请输入域名，例如 例子.中国。", "Enter a domain name such as bücher.example."));
        return op === "encode" ? new URL("https://" + name).hostname : punycode.toUnicode(name);
      }).join("\n");
    },
  },
  radix: { fields: [["from", t("原进制", "Input base"), options(["10", "2", "8", "16"])], ["to", t("目标进制", "Output base"), options(["16", "2", "8", "10"])]], run: radix },
  json: {
    fields: [action([["pretty", t("格式化及校验", "Format and validate")], ["min", t("压缩", "Minify")], ["quote", t("字符串转义", "Escape as a string")], ["unquote", t("还原字符串", "Unescape a string")]])],
    filename: t("结果.json", "result.json"),
    run: (value, { action: op }) => {
      if (op === "quote") return JSON.stringify(value);
      const json = JSON.parse(value);
      if (op === "unquote") {
        assert(typeof json === "string", t("请输入包含双引号的 JSON 字符串。", "Enter a JSON string enclosed in double quotes."));
        return { text: json, filename: t("结果.txt", "result.txt") };
      }
      return op === "min" ? JSON.stringify(json) : pretty(json);
    },
  },
  "json-query": { fields: [action([["encode", t("JSON → 查询参数", "JSON → query string")], ["decode", t("查询参数 → JSON", "Query string → JSON")]])], run: jsonQuery },
  xml: {
    fields: [action([["format", t("格式化 XML", "Format XML")], ["encode", "XML → JSON"], ["decode", "JSON → XML"]])],
    run: (value, { action: op }) => {
      if (op === "decode") {
        const text = generateXml(JSON.parse(value));
        parseXml(text);
        return { text, filename: t("结果.xml", "result.xml") };
      }
      const xml = parseXml(value);
      if (op === "encode") return { text: pretty(xmlToObject(xml.documentElement)), filename: t("结果.json", "result.json") };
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
      return { text: new XMLSerializer().serializeToString(xml), filename: t("结果.xml", "result.xml") };
    },
  },
  yaml: {
    fields: [action([["encode", "YAML → JSON"], ["decode", "JSON → YAML"], ["format", t("格式化 YAML", "Format YAML")]])],
    run: async (value, { action: op }) => {
      const { load, dump } = await docs();
      const result = op === "decode" ? JSON.parse(value) : load(value);
      assert(result !== undefined, t("请输入 YAML 或 JSON。", "Enter YAML or JSON."));
      return op === "encode" ? { text: pretty(result), filename: t("结果.json", "result.json") }
        : { text: dump(result, { lineWidth: 100 }), filename: t("结果.yaml", "result.yaml") };
    },
  },
  csv: {
    fields: [action([["encode", t("表格 → JSON", "Table → JSON")], ["decode", t("JSON → 表格", "JSON → table")]]), ["delimiter", t("分隔符", "Delimiter"), [["csv", t("逗号 CSV", "Comma (CSV)")], ["tsv", t("制表符 TSV", "Tab (TSV)")]]]],
    run: table,
  },
  "json-types": { filename: "root.d.ts", run: jsonTypes },
  "code-format": {
    fields: [action([["format", t("格式化", "Format")], ["min", t("压缩", "Minify")], ["html-js", t("HTML → JavaScript 字符串", "HTML → JavaScript string")]]), ["language", t("语言", "Language"), options(["HTML", "CSS", "JavaScript"])]],
    run: async (value, { action: op, language }) => {
      if (op === "html-js") return `const html = ${JSON.stringify(value).replace(/</g, "\\u003c")};`;
      const format = (language === "JavaScript" ? "js" : language.toLowerCase());
      const code = await import("./vendor/code.mjs");
      if (op === "format") return { text: code.beautify[format](value, { indent_size: 2 }), filename: t("结果.{1}", "result.{1}", format) };
      if (format === "js") return { text: (await code.minifyJS(value, { mangle: false, compress: false })).code, filename: t("结果.min.js", "result.min.js") };
      if (format === "html") return { text: await code.minifyHTML(value, { collapseWhitespace: true, removeComments: true, conservativeCollapse: true }), filename: t("结果.min.html", "result.min.html") };
      const wrapped = await code.minifyHTML(`<style>${value}</style>`, { minifyCSS: true });
      assert(/^<style>[\s\S]*<\/style>$/.test(wrapped), t("请输入有效的 CSS。", "Enter valid CSS."));
      return { text: wrapped.slice(7, -8), filename: t("结果.min.css", "result.min.css") };
    },
  },
  sql: {
    fields: [["language", t("SQL 方言", "SQL dialect"), options(["sql", "mysql", "postgresql", "sqlite", "tsql", "bigquery"]) ]],
    filename: t("结果.sql", "result.sql"),
    run: async (value, { language }) => (await import("./vendor/code.mjs")).formatSQL(value, { language, tabWidth: 2, keywordCase: "upper" }),
  },
  markdown: {
    filename: t("结果.html", "result.html"),
    example: t("# 公式笔记\n\n行内公式 $E=mc^2$\n\n$$\\int_0^1 x^2\\,dx = \\frac{1}{3}$$", "# Math notes\n\nInline equation $E=mc^2$\n\n$$\\int_0^1 x^2\\,dx = \\frac{1}{3}$$"),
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
    fields: [action([["match", t("匹配提取", "Extract matches")], ["replace", t("替换", "Replace")], ["code", t("生成 JavaScript", "Generate JavaScript")]]), ["pattern", t("表达式", "Expression"), "text", "\\w+"], ["flags", t("标记", "Flags"), "text", "g"], ["replacement", t("替换内容", "Replacement"), "text"]],
    run: regexWorker,
  },
  "text-count": {
    run: (value) => {
      const words = value.match(/[\p{Script=Latin}\d]+(?:['’][\p{Script=Latin}\d]+)*/gu) || [];
      return [t("字符（含空白） {1}", "Characters including spaces: {1}", [...value].length), t("字符（去空白） {1}", "Characters without whitespace: {1}", [...value.replace(/\s/g, "")].length),
        t("汉字 {1}", "Han characters: {1}", (value.match(/\p{Script=Han}/gu) || []).length), t("拉丁字母词及数字串 {1}", "Latin words and numbers: {1}", words.length),
        t("行数 {1}", "Lines: {1}", value ? lines(value).length : 0), t("UTF-8 字节 {1}", "UTF-8 bytes: {1}", utf8.encode(value).length)].join("\n");
    },
  },
  "text-clean": {
    fields: [action([["unique", t("逐行去重", "Remove duplicate lines")], ["sort", t("排序", "Sort lines")], ["trim", t("清理空行和首尾空格", "Trim lines and remove blank lines")], ["half", t("转半角", "Convert to half-width")], ["full", t("转全角", "Convert to full-width")]])],
    run: (value, { action: op }) => {
      if (op === "unique") return [...new Set(lines(value))].join("\n");
      if (op === "sort") return lines(value).sort((a, b) => a.localeCompare(b, en ? "en" : "zh-CN", { numeric: true })).join("\n");
      if (op === "trim") return lines(value).map((line) => line.trim()).filter(Boolean).join("\n");
      if (op === "half") return value.replace(/[！-～　]/g, (char) => char === "　" ? " " : String.fromCharCode(char.charCodeAt(0) - 0xfee0));
      return value.replace(/[ -~]/g, (char) => char === " " ? "　" : String.fromCharCode(char.charCodeAt(0) + 0xfee0));
    },
  },
  case: {
    fields: [action([["upper", t("大写", "Uppercase")], ["lower", t("小写", "Lowercase")], ["title", t("首字母大写", "Capitalize words")], ["camel", t("驼峰", "camelCase")], ["snake", t("下划线", "snake_case")]])],
    run: (value, { action: op }) => {
      if (op === "upper") return value.toUpperCase();
      if (op === "lower") return value.toLowerCase();
      if (op === "title") return value.toLowerCase().replace(/(^|[^\p{L}\d])\p{L}/gu, (char) => char.toUpperCase());
      const words = value.replace(/([a-z\d])([A-Z])/g, "$1 $2").toLowerCase().match(/[\p{L}\d]+/gu) || [];
      return op === "snake" ? words.join("_") : words.map((word, index) => index ? word[0].toUpperCase() + word.slice(1) : word).join("");
    },
  },
  chinese: {
    fields: [action([["pinyin", t("汉语拼音", "Pinyin")], ["cn", t("转简体", "Simplified Chinese")], ["tw", t("转繁体（台湾）", "Traditional Chinese (Taiwan)")], ["hk", t("转繁体（香港）", "Traditional Chinese (Hong Kong)")]])],
    run: async (value, { action: op }) => {
      const { pinyin, Converter } = await import("./vendor/chinese.mjs");
      return op === "pinyin" ? pinyin(value, { toneType: "symbol" }) : Converter({ from: op === "cn" ? "t" : "cn", to: op })(value);
    },
  },
  timestamp: {
    fields: [action([["read", t("时间戳 → 日期", "Timestamp → date")], ["write", t("日期 → 时间戳", "Date → timestamp")], ["now", t("当前时间", "Current time")]]), ["unit", t("时间戳单位", "Timestamp unit"), [["seconds", t("秒", "Seconds")], ["milliseconds", t("毫秒", "Milliseconds")]]]],
    example: t("2026-12-27T12:00:00+08:00 或 1798344000", "2026-12-27T12:00:00+08:00 or 1798344000"),
    run: (value, { action: op, unit }) => {
      const input = value.trim();
      if (op === "read") assert(/^-?\d+(?:\.\d+)?$/.test(input), t("请输入数字时间戳。", "Enter a numeric timestamp."));
      if (op === "write") assert(/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})?)?$/.test(input), t("请输入 ISO 日期，例如 2026-12-27T12:00:00+08:00。", "Enter an ISO date such as 2026-12-27T12:00:00+08:00."));
      const date = op === "now" ? new Date() : op === "read"
        ? new Date(Number(input) * (unit === "seconds" ? 1000 : 1))
        : new Date(input.length === 10 ? input + "T00:00:00" : input);
      assert(Number.isFinite(date.getTime()), t("时间超出可转换范围。", "Date is out of range."));
      if (op === "write") assert(new Date(input.slice(0, 10) + "T00:00:00Z").toISOString().slice(0, 10) === input.slice(0, 10), t("日期不存在。", "This date does not exist."));
      return t("UTC {1}\n本地时间 {2}\n秒 {3}\n毫秒 {4}", "UTC {1}\nLocal time {2}\nSeconds {3}\nMilliseconds {4}", date.toISOString(), date.toLocaleString(en ? "en" : undefined), Math.floor(date.getTime() / 1000), date.getTime());
    },
  },
  qrcode: {
    fields: [["ecc", t("纠错等级", "Error correction"), options(["M", "L", "Q", "H"])]],
    run: async (value, { ecc }) => {
      assert(value.trim() && utf8.encode(value).length < 2960, t("请输入适合二维码长度的内容。", "Enter text to encode in the QR code."));
      const { qrcode } = await codecs();
      qrcode.stringToBytes = (text) => Array.from(utf8.encode(text));
      const qr = qrcode(0, ecc);
      try {
        qr.addData(value, "Byte");
        qr.make();
      } catch {
        throw new Error(t("内容过长，请缩短内容或降低纠错等级。", "Shorten the text or lower the error correction level."));
      }
      const count = qr.getModuleCount();
      const size = 6;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = (count + 8) * size;
      canvas.setAttribute("aria-label", t("二维码预览", "QR code preview"));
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
      button.textContent = t("下载二维码 PNG", "Download QR code as PNG");
      button.onclick = () => canvas.toBlob((blob) => downloadFile(blob, t("二维码.png", "qr-code.png")));
      const preview = document.createElement("div");
      preview.append(canvas, button);
      return { text: value, preview };
    },
  },
  color: { example: "#184b39", run: colors },
  robots: {
    fields: [["agent", "User-agent", "text", "*"], ["sitemap", t("Sitemap 地址", "Sitemap URL"), "text"]],
    example: "Disallow: /admin/\nAllow: /",
    filename: "robots.txt",
    run: (value, { agent, sitemap }) => {
      assert(/^[\w*-]+$/.test(agent), t("User-agent 只能包含字母、数字、连字符、下划线或星号。", "User-agent may contain only letters, digits, hyphens, underscores or an asterisk."));
      const rules = lines(value).map((line) => line.trim()).filter(Boolean);
      assert(rules.every((rule) => /^(?:Allow|Disallow):\s*(?:\/\S*)?$/i.test(rule) || rule.startsWith("#")), t("每行输入 Allow: /路径、Disallow: /路径或注释。", "Enter one Allow: /path, Disallow: /path or comment per line."));
      if (sitemap) assert(/^https?:\/\/\S+$/i.test(sitemap), t("Sitemap 必须是完整 HTTP(S) 地址。", "Enter a full HTTP or HTTPS sitemap URL."));
      return [`User-agent: ${agent}`, ...(rules.length ? rules : ["Disallow:"]), ...(sitemap ? ["", `Sitemap: ${sitemap}`] : [])].join("\n") + "\n";
    },
  },
  "html-inspect": { example: t("<title>网页标题</title>\n<meta name=\"description\" content=\"网页说明\">", "<title>Page title</title>\n<meta name=\"description\" content=\"Page description\">"), run: htmlInspect },
  "keyword-density": {
    fields: [["term", t("关键词（用逗号分隔）", "Keywords (comma-separated)"), "text"]],
    run: (value, { term }) => {
      const text = value.toLowerCase();
      const segments = new Intl.Segmenter(en ? "en" : "zh-CN", { granularity: "word" }).segment(text);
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
      return [t("分词总数 {1}", "Total tokens: {1}", total), ...entries.map((keyword) => {
        const count = text.split(keyword).length - 1;
        return t("{1}\t出现 {2} 次\t{3}（次数 / 分词总数）", "{1}\tOccurrences: {2}\t{3} (occurrences / total tokens)", keyword, count, percentage(count));
      }), t("高频词", "Most frequent words"), ...[...wordCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([word, count]) => `${word}\t${count}\t${percentage(count)}`)].join("\n");
    },
  },
  "user-agent": {
    initial: navigator.userAgent,
    run: (value) => {
      const ua = value.trim();
      const patterns = [["Edge", /Edg(?:e|A|iOS)?\/([\d.]+)/], ["Opera", /OPR\/([\d.]+)/], ["Samsung Internet", /SamsungBrowser\/([\d.]+)/],
        ["Firefox", /(?:Firefox|FxiOS)\/([\d.]+)/], ["Chrome", /(?:Chrome|CriOS)\/([\d.]+)/], ["Safari", /Version\/([\d.]+).*Safari/]];
      const match = patterns.find(([, re]) => re.test(ua));
      const os = /Android/.test(ua) ? "Android" : /iPhone|iPad|iPod/.test(ua) ? "iOS/iPadOS" : /Windows/.test(ua) ? "Windows" : /Macintosh/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : t("未知", "Unknown");
      return t("浏览器 {1}\n系统 {2}\n移动标识 {3}\n\n{4}", "Browser: {1}\nOperating system: {2}\nMobile indicator: {3}\n\n{4}", match ? `${match[0]} ${match[1].exec(ua)[1]}` : t("未知", "Unknown"), os, /Mobile|Android|iP(?:hone|ad|od)/.test(ua) ? t("有", "Yes") : t("无", "No"), ua);
    },
  },
  subnet: { example: "192.168.1.3/24", run: subnet },
  password: {
    fields: [["length", t("长度", "Length"), "number", 20], ["count", t("数量", "Count"), "number", 3], ["alphabet", t("字符", "Characters"), [["full", t("字母、数字和符号", "Letters, digits and symbols")], ["basic", t("字母和数字", "Letters and digits")]]]],
    input: false, file: false, run: password,
  },
  hash: {
    fields: [["algorithm", t("算法", "Algorithm"), options(["SHA-256", "SHA-384", "SHA-512"])]],
    file: "binary",
    run: async (value, { algorithm }, file) => {
      assert(!file || file.size <= 100_000_000, t("文件最多 100 MB。", "Files must be 100 MB or smaller."));
      const digest = await crypto.subtle.digest(algorithm, file ? await file.arrayBuffer() : utf8.encode(value));
      return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
    },
  },
  uuid: {
    fields: [["count", t("生成数量", "Number to generate"), "number", 5]],
    input: false, file: false,
    run: (_, { count }) => {
      assert(/^\d+$/.test(count) && +count >= 1 && +count <= 500, t("生成数量范围为 1–500。", "Generate between 1 and 500 values."));
      return Array.from({ length: Number(count) }, () => crypto.randomUUID()).join("\n");
    },
  },
  calculator: {
    fields: [action([["expression", t("表达式", "Expression")], ["convert", t("单位换算", "Unit conversion")]]), ["group", t("类别", "Category"), [["length", t("长度", "Length")], ["area", t("面积", "Area")], ["volume", t("体积", "Volume")], ["mass", t("质量", "Mass")], ["data", t("数据容量", "Data size")], ["time", t("时间", "Time")], ["temperature", t("温度", "Temperature")]]], ["from", t("原单位", "From unit"), "text", "km"], ["to", t("目标单位", "To unit"), "text", "m"]],
    example: t("(2 + 3) * 4 或输入一个数字换算单位", "(2 + 3) * 4 or a number to convert"),
    run: unitConvert,
  },
};
