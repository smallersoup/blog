import { t } from "./locale.js";
import { mountUtility } from "./utility-form.js";
import { fileTools } from "./file-lab.js";
const action = (values) => ["action", t("操作", "Action"), values];
const number = (name, value) => ["count", name, "number", value];
function integer(value, min, max) {
  if (!/^-?\d+$/.test(value) || +value < min || +value > max)
    throw Error(t("请输入 {1} 至 {2} 之间的整数。", "Enter an integer between {1} and {2}.", min, max));
  return +value;
}
function day(s) {
  const date = new Date(s + "T00:00:00Z");
  if (!/^\d{4}-\d\d-\d\d$/.test(s) || !Number.isFinite(+date) || date.toISOString().slice(0, 10) !== s)
    throw Error(t("请填写有效日期，例如 2026-01-01。", "Enter a valid date such as 2026-01-01."));
  return +date;
}
function fraction(value) {
  const m =
    /^([+-]?\d{1,100})(?:\/(\d{1,100}))?\s*([+\-*/×÷])\s*([+-]?\d{1,100})(?:\/(\d{1,100}))?$/.exec(
      value.trim(),
    );
  if (!m) throw Error(t("请写两个分数和一个运算符，例如 1/2 + 1/3。", "Enter two fractions and an operator, such as 1/2 + 1/3."));
  const [, x, y = "1", op, z, denominator = "1"] = m;
  const [a, b, c, d] = [x, y, z, denominator].map(BigInt);
  if (!b || !d) throw Error(t("分母不能为零。", "The denominator cannot be zero."));
  let [n, den] =
    op === "+"
      ? [a * d + c * b, b * d]
      : op === "-"
        ? [a * d - c * b, b * d]
        : "×*".includes(op)
          ? [a * c, b * d]
          : [a * d, b * c];
  if (!den) throw Error(t("除数不能为零。", "Cannot divide by zero."));
  if (den < 0n) {
    n = -n;
    den = -den;
  }
  let u = n < 0n ? -n : n,
    v = den;
  while (v) [u, v] = [v, u % v];
  return den === u ? String(n / u) : String(n / u) + "/" + String(den / u);
}
function amount(value) {
  const m = /^(-?)(\d{1,16})(?:\.(\d{1,2}))?$/.exec(value.trim());
  if (!m) throw Error(t("请输入不超过 16 位整数和 2 位小数的金额。", "Enter an amount with up to 16 integer digits and two decimal places."));
  const digits = "零壹贰叁肆伍陆柒捌玖",
    whole = m[2].replace(/^0+/, "");
  let result = "",
    pending = false;
  for (let i = 0; i < whole.length; i++) {
    const pos = whole.length - i - 1,
      n = +whole[i];
    if (n) {
      if (pending) result += "零";
      result += digits[n] + ["", "拾", "佰", "仟"][pos % 4];
      pending = false;
    } else pending = true;
    if (pos % 4 === 0 && +whole.slice(Math.max(0, i - 3), i + 1))
      result += ["", "万", "亿", "兆"][pos / 4];
  }
  const [j, f] = (m[3] || "").padEnd(2, "0").split("").map(Number);
  return (
    (m[1] && (whole || j || f) ? "负" : "") +
    (result || "零") +
    "元" +
    (j ? digits[j] + "角" : whole && f ? "零" : "") +
    (f ? digits[f] + "分" : j ? "" : "整")
  );
}
const statuses = [
  ["100 Continue", "继续请求", "Continue sending the request"],
  ["101 Switching Protocols", "切换协议", "The server is switching protocols"],
  ["200 OK", "请求成功", "The request succeeded"],
  ["201 Created", "已创建", "A resource was created"],
  ["202 Accepted", "已接受", "The server accepted the request for processing"],
  ["204 No Content", "无响应正文", "The response has no body"],
  ["206 Partial Content", "部分内容", "The response contains part of a resource"],
  ["300 Multiple Choices", "多种选择", "Several representations are available"],
  ["301 Moved Permanently", "永久重定向", "The resource has a new permanent URL"],
  ["302 Found", "临时重定向", "The resource is temporarily at a different URL"],
  ["303 See Other", "访问其他地址", "Retrieve the result at another URL"],
  ["304 Not Modified", "未修改，使用缓存", "Reuse the cached response"],
  ["307 Temporary Redirect", "临时重定向，保留方法", "Follow the temporary redirect with the same method"],
  ["308 Permanent Redirect", "永久重定向，保留方法", "Follow the permanent redirect with the same method"],
  ["400 Bad Request", "请求无效", "The server could not process the request"],
  ["401 Unauthorized", "需要身份验证", "Authentication is required"],
  ["403 Forbidden", "禁止访问", "Access was denied"],
  ["404 Not Found", "未找到", "The requested resource was not found"],
  ["405 Method Not Allowed", "不允许该请求方法", "The resource does not support this method"],
  ["406 Not Acceptable", "不可接受", "No acceptable representation is available"],
  ["408 Request Timeout", "请求超时", "The request took too long to arrive"],
  ["409 Conflict", "冲突", "The request conflicts with the current state"],
  ["410 Gone", "资源已移除", "The resource is no longer available"],
  ["413 Content Too Large", "请求内容过大", "The request body is too large"],
  ["414 URI Too Long", "地址过长", "The request URI is too long"],
  ["415 Unsupported Media Type", "不支持的媒体类型", "The request uses an unsupported media type"],
  ["416 Range Not Satisfiable", "请求范围无效", "The requested range is unavailable"],
  ["418 I'm a teapot", "茶壶（保留）", "Reserved"],
  ["422 Unprocessable Content", "无法处理内容", "The server could not process the supplied content"],
  ["426 Upgrade Required", "需要升级协议", "The client must upgrade the protocol"],
  ["429 Too Many Requests", "请求过多", "The client has sent too many requests"],
  ["451 Unavailable For Legal Reasons", "因法律原因不可用", "Access is restricted for legal reasons"],
  ["500 Internal Server Error", "服务器内部错误", "The server encountered an unexpected error"],
  ["501 Not Implemented", "尚未实现", "The server does not implement this functionality"],
  ["502 Bad Gateway", "网关错误", "The gateway received an invalid upstream response"],
  ["503 Service Unavailable", "服务不可用", "The service is temporarily unavailable"],
  ["504 Gateway Timeout", "网关超时", "The upstream server did not respond in time"],
  ["505 HTTP Version Not Supported", "不支持该 HTTP 版本", "The server does not support this HTTP version"],
].map(([status, zh, english]) => status + " " + t(zh, english));
const controlNames =
  "NUL SOH STX ETX EOT ENQ ACK BEL BS HT LF VT FF CR SO SI DLE DC1 DC2 DC3 DC4 NAK SYN ETB CAN EM SUB ESC FS GS RS US SPACE".split(
    " ",
  );

function subtitle(input, { action, count }) {
  const vtt = action === "vtt",
    offset = integer(count, -86400000, 86400000);
  function stamp(s) {
    const [time, ms] = s.split(/[,.]/);
    const total =
      time.split(":").reduce((n, part) => n * 60 + Number(part), 0) * 1000 + Number(ms) + offset;
    if (total < 0) throw Error(t("偏移后时间早于零点，请减少提前量。", "The shift moves a cue before time zero. Use a smaller offset."));
    const seconds = Math.floor(total / 1000);
    return (
      [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
        .map((n) => String(n).padStart(2, "0"))
        .join(":") +
      (vtt ? "." : ",") +
      String(total % 1000).padStart(3, "0")
    );
  }
  const data = input
    .replace(/\r\n?/g, "\n")
    .trim()
    .replace(/^WEBVTT[^\n]*\n+/, "");
  const blocks = data.split(/\n[ \t]*\n+/).map((block, i) => {
    const lines = block.split("\n");
    if (!lines[0].includes("-->")) lines.shift();
    const pair = (lines.shift() || "").match(
      /^((?:\d{2,}:)?[0-5]\d:[0-5]\d[.,]\d{3})\s+-->\s+((?:\d{2,}:)?[0-5]\d:[0-5]\d[.,]\d{3})(?:\s.*)?$/,
    );
    if (!pair || !lines.length) throw Error(t("第 {1} 段缺少有效时间轴或正文。", "Cue {1} needs a valid time range and some text.", i + 1));
    return (
      (vtt ? "" : i + 1 + "\n") + stamp(pair[1]) + " --> " + stamp(pair[2]) + "\n" + lines.join("\n")
    );
  });
  return {
    text: (vtt ? "WEBVTT\n\n" : "") + blocks.join("\n\n") + "\n",
    filename: vtt ? t("字幕.vtt", "subtitles.vtt") : t("字幕.srt", "subtitles.srt"),
  };
}
const sizes = [
  [841, 1189],
  [594, 841],
  [420, 594],
  [297, 420],
  [210, 297],
  [148, 210],
  [105, 148],
  [74, 105],
  [52, 74],
  [37, 52],
  [26, 37],
];
mountUtility({
  ...fileTools,
  "date-calc": {
    example: "2025-12-31",
    fields: [
      action([
        ["diff", t("相差天数", "Days between dates")],
        ["add", t("加减天数", "Add or subtract days")],
      ]),
      ["end", t("结束日期", "End date"), "date", "2026-01-02"],
      number(t("加减天数", "Add or subtract days"), 7),
    ],
    run(value, { action, end, count }) {
      const start = day(value.trim());
      if (action === "diff") return t("相差 {1} 天", "Days apart: {1}", Math.abs(day(end) - start) / 86400000);
      const date = new Date(start + integer(count, -365000, 365000) * 86400000);
      if (date.getUTCFullYear() < 0 || date.getUTCFullYear() > 9999) throw Error(t("结果超出四位年份。", "The resulting year exceeds four digits."));
      return date.toISOString().slice(0, 10);
    },
  },
  fraction: { example: "1/3 + 1/6", run: fraction },
  rmb: { example: "1001.05", run: amount },
  coin: {
    input: false,
    file: false,
    fields: [number(t("抛掷次数", "Number of flips"), 1)],
    run(_, { count }) {
      const draws = crypto.getRandomValues(new Uint8Array(integer(count, 1, 1000)));
      const heads = draws.filter((n) => n % 2).length;
      return (
        t("正面 {1} 次 · 反面 {2} 次\n", "Heads: {1} · Tails: {2}\n", heads, draws.length - heads) +
        Array.from(draws, (n) => (n % 2 ? t("正面", "Heads") : t("反面", "Tails"))).join("  ")
      );
    },
  },
  picker: {
    initial: t("米饭\n面条\n饺子\n火锅", "Rice\nNoodles\nDumplings\nHot pot"),
    fields: [number(t("抽取个数", "Number to pick"), 1)],
    run(value, { count }) {
      const items = [
        ...new Set(
          value
            .split(/\r?\n/)
            .map((s) => s.trim())
            .filter(Boolean),
        ),
      ];
      const size = integer(count, 1, 1000);
      if (items.length < size) throw Error(t("候选项数量不足，请增加不同的选项。", "Add more distinct entries or pick fewer items."));
      for (let i = 0; i < size; i++) {
        const j = i + Math.floor(Math.random() * (items.length - i));
        [items[i], items[j]] = [items[j], items[i]];
      }
      return items.slice(0, size).join("\n");
    },
  },
  paper: {
    input: false,
    file: false,
    fields: [
      ["size", t("纸张", "Paper size"), [4, 3, 5, 0, 1, 2, 6, 7, 8, 9, 10].map((i) => [i, "A" + i])],
      number("DPI", 300),
    ],
    run(_, { size, count }) {
      const [w, h] = sizes[size],
        px = (n) => Math.round((n * integer(count, 1, 4800)) / 25.4);
      return "A" + size + " · " + w + " × " + h + " mm\n" + px(w) + " × " + px(h) + " px";
    },
  },
  cron: {
    example: "0 9 * * 1-5",
    async run(value) {
      const { parseCronExpression } = await import("./vendor/cron.mjs");
      if (!/^[\d*/,\-A-Za-z ]{1,140}$/.test(value.trim()) || /[0-9]{4}|\/0(?:\D|$)/.test(value))
        throw Error(t("请检查 Cron 时间段和步长。", "Check the ranges and steps in your cron expression."));
      const dates = parseCronExpression(value.trim()).getNextDates(10);
      return (
        Intl.DateTimeFormat().resolvedOptions().timeZone +
        "\n" +
        dates.map((d) => d.toLocaleString("sv-SE")).join("\n")
      );
    },
  },
  barcode: {
    example: "BOX-2026",
    fields: [["format", t("编码", "Barcode format"), ["CODE128", "EAN13", "CODE39"].map((x) => [x, x])]],
    async run(value, { format }) {
      const text = value.trim();
      if (!text || text.length > 100) throw Error(t("请输入 1 至 100 个字符。", "Enter 1 to 100 characters."));
      const { drawBarcode } = await import("./vendor/barcode.mjs");
      const canvas = document.createElement("canvas");
      try {
        drawBarcode(canvas, text, { format, margin: 16, height: 100 });
      } catch {
        throw Error(t("输入不符合条码格式，请检查字符和校验位。", "Check the barcode format, characters and check digit."));
      }
      return {
        text,
        preview: canvas,
        blob: await new Promise((resolve) => canvas.toBlob(resolve)),
        filename: t("条形码.png", "barcode.png"),
      };
    },
  },
  "http-status": {
    example: t("404 或 5xx，留空查看全部", "Enter 404 or 5xx, or leave blank to list all codes."),
    run(value) {
      const query = value
        .trim()
        .toLowerCase()
        .replace(/^([1-5])xx$/, "$1");
      return (
        statuses
          .filter((s) => (/^\d+$/.test(query) ? s.startsWith(query) : s.toLowerCase().includes(query)))
          .join("\n") || t("未找到匹配的状态码。", "No matching status codes.")
      );
    },
  },
  ascii: {
    fields: [
      action([
        ["dec", t("十进制查询", "Look up by decimal value")],
        ["char", t("字符查询", "Look up by character")],
      ]),
    ],
    example: t("65，留空查看全部", "Enter 65 or leave blank to list all characters."),
    run(value, { action }) {
      const codes = !value
        ? Array.from({ length: 128 }, (_, i) => i)
        : action === "dec"
          ? value
              .trim()
              .split(/[\s,，]+/)
              .map((n) => integer(n, 0, 127))
          : Array.from(value, (c) => c.codePointAt(0));
      if (codes.length > 1024 || codes.some((n) => n > 127))
        throw Error(t("请使用 ASCII 范围内的字符，最多 1024 个。", "Enter up to 1,024 ASCII characters."));
      return (
        t("十进制\tHEX\t二进制\t字符\n", "Decimal\tHex\tBinary\tCharacter\n") +
        codes
          .map((n) =>
            [
              n,
              n.toString(16).toUpperCase().padStart(2, "0"),
              n.toString(2).padStart(8, "0"),
              controlNames[n] || (n === 127 ? "DEL" : String.fromCharCode(n)),
            ].join("\t"),
          )
          .join("\n")
      );
    },
  },
  table: {
    example: t("名称\t数量\n苹果\t3", "Name\tQuantity\nApples\t3"),
    fields: [
      action([
        ["md", "Markdown"],
        ["html", "HTML"],
      ]),
    ],
    run(value, { action }) {
      const rows = value
        .replace(/[\r\n]+$/, "")
        .split(/\r?\n/)
        .map((r) => r.split("\t"));
      if (!value.trim() || rows.some((r) => r.length !== rows[0].length))
        throw Error(t("请检查表格各行的列数。", "Each row must have the same number of columns."));
      if (action === "md") {
        const lines = rows.map(
          (row) =>
            "| " +
            row.map((cell) => cell.replaceAll("\\", "\\\\").replaceAll("|", "\\|")).join(" | ") +
            " |",
        );
        lines.splice(1, 0, "| " + "--- | ".repeat(rows[0].length).trimEnd());
        return { text: lines.join("\n"), filename: t("表格.md", "table.md") };
      }
      return {
        text:
          "<table>\n" +
          rows
            .map((row, i) => {
              const tag = i ? "td" : "th";
              return (
                "  <tr>" +
                row
                  .map(
                    (s) =>
                      "<" +
                      tag +
                      ">" +
                      s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;") +
                      "</" +
                      tag +
                      ">",
                  )
                  .join("") +
                "</tr>"
              );
            })
            .join("\n") +
          "\n</table>",
        filename: t("表格.html", "table.html"),
      };
    },
  },
  subtitle: {
    example: t("1\n00:00:01,000 --> 00:00:03,000\n你好", "1\n00:00:01,000 --> 00:00:03,000\nHello"),
    fields: [
      action([
        ["vtt", t("转为 WebVTT", "Convert to WebVTT")],
        ["srt", t("转为 SRT", "Convert to SRT")],
      ]),
      number(t("偏移（毫秒）", "Offset (ms)"), 0),
    ],
    run: subtitle,
  },
});
