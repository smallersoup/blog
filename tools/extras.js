import { mountUtility } from "./utility-form.js";
import { fileTools } from "./file-lab.js";
const action = (values) => ["action", "操作", values];
const number = (name, value) => ["count", name, "number", value];
function integer(value, min, max) {
  if (!/^-?\d+$/.test(value) || +value < min || +value > max)
    throw Error("请输入 " + min + " 至 " + max + " 之间的整数。");
  return +value;
}
function day(s) {
  const date = new Date(s + "T00:00:00Z");
  if (!/^\d{4}-\d\d-\d\d$/.test(s) || !Number.isFinite(+date) || date.toISOString().slice(0, 10) !== s)
    throw Error("请填写有效日期，例如 2026-01-01。");
  return +date;
}
function fraction(value) {
  const m =
    /^([+-]?\d{1,100})(?:\/(\d{1,100}))?\s*([+\-*/×÷])\s*([+-]?\d{1,100})(?:\/(\d{1,100}))?$/.exec(
      value.trim(),
    );
  if (!m) throw Error("请写两个分数和一个运算符，例如 1/2 + 1/3。");
  const [, x, y = "1", op, z, t = "1"] = m;
  const [a, b, c, d] = [x, y, z, t].map(BigInt);
  if (!b || !d) throw Error("分母不能为零。");
  let [n, den] =
    op === "+"
      ? [a * d + c * b, b * d]
      : op === "-"
        ? [a * d - c * b, b * d]
        : "×*".includes(op)
          ? [a * c, b * d]
          : [a * d, b * c];
  if (!den) throw Error("除数不能为零。");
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
  if (!m) throw Error("请输入不超过 16 位整数和 2 位小数的金额。");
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
const statuses = `100 Continue 继续请求
101 Switching Protocols 切换协议
200 OK 请求成功
201 Created 已创建
202 Accepted 已接受
204 No Content 无响应正文
206 Partial Content 部分内容
300 Multiple Choices 多种选择
301 Moved Permanently 永久重定向
302 Found 临时重定向
303 See Other 访问其他地址
304 Not Modified 未修改，使用缓存
307 Temporary Redirect 临时重定向，保留方法
308 Permanent Redirect 永久重定向，保留方法
400 Bad Request 请求无效
401 Unauthorized 需要身份验证
403 Forbidden 禁止访问
404 Not Found 未找到
405 Method Not Allowed 不允许该请求方法
406 Not Acceptable 不可接受
408 Request Timeout 请求超时
409 Conflict 冲突
410 Gone 资源已移除
413 Content Too Large 请求内容过大
414 URI Too Long 地址过长
415 Unsupported Media Type 不支持的媒体类型
416 Range Not Satisfiable 请求范围无效
418 I'm a teapot 茶壶（保留）
422 Unprocessable Content 无法处理内容
426 Upgrade Required 需要升级协议
429 Too Many Requests 请求过多
451 Unavailable For Legal Reasons 因法律原因不可用
500 Internal Server Error 服务器内部错误
501 Not Implemented 尚未实现
502 Bad Gateway 网关错误
503 Service Unavailable 服务不可用
504 Gateway Timeout 网关超时
505 HTTP Version Not Supported 不支持该 HTTP 版本`.split("\n");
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
    if (total < 0) throw Error("偏移后时间早于零点，请减少提前量。");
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
    if (!pair || !lines.length) throw Error("第 " + (i + 1) + " 段缺少有效时间轴或正文。");
    return (
      (vtt ? "" : i + 1 + "\n") + stamp(pair[1]) + " --> " + stamp(pair[2]) + "\n" + lines.join("\n")
    );
  });
  return {
    text: (vtt ? "WEBVTT\n\n" : "") + blocks.join("\n\n") + "\n",
    filename: vtt ? "字幕.vtt" : "字幕.srt",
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
        ["diff", "相差天数"],
        ["add", "加减天数"],
      ]),
      ["end", "结束日期", "date", "2026-01-02"],
      number("加减天数", 7),
    ],
    run(value, { action, end, count }) {
      const start = day(value.trim());
      if (action === "diff") return "相差 " + Math.abs(day(end) - start) / 86400000 + " 天";
      const date = new Date(start + integer(count, -365000, 365000) * 86400000);
      if (date.getUTCFullYear() < 0 || date.getUTCFullYear() > 9999) throw Error("结果超出四位年份。");
      return date.toISOString().slice(0, 10);
    },
  },
  fraction: { example: "1/3 + 1/6", run: fraction },
  rmb: { example: "1001.05", run: amount },
  coin: {
    input: false,
    file: false,
    fields: [number("抛掷次数", 1)],
    run(_, { count }) {
      const draws = crypto.getRandomValues(new Uint8Array(integer(count, 1, 1000)));
      const heads = draws.filter((n) => n % 2).length;
      return (
        "正面 " +
        heads +
        " 次 · 反面 " +
        (draws.length - heads) +
        " 次\n" +
        Array.from(draws, (n) => (n % 2 ? "正面" : "反面")).join("  ")
      );
    },
  },
  picker: {
    initial: "米饭\n面条\n饺子\n火锅",
    fields: [number("抽取个数", 1)],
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
      if (items.length < size) throw Error("候选项数量不足，请增加不同的选项。");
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
      ["size", "纸张", [4, 3, 5, 0, 1, 2, 6, 7, 8, 9, 10].map((i) => [i, "A" + i])],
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
        throw Error("请检查 Cron 时间段和步长。");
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
    fields: [["format", "编码", ["CODE128", "EAN13", "CODE39"].map((x) => [x, x])]],
    async run(value, { format }) {
      const text = value.trim();
      if (!text || text.length > 100) throw Error("请输入 1 至 100 个字符。");
      const { drawBarcode } = await import("./vendor/barcode.mjs");
      const canvas = document.createElement("canvas");
      try {
        drawBarcode(canvas, text, { format, margin: 16, height: 100 });
      } catch {
        throw Error("输入不符合条码格式，请检查字符和校验位。");
      }
      return {
        text,
        preview: canvas,
        blob: await new Promise((resolve) => canvas.toBlob(resolve)),
        filename: "条形码.png",
      };
    },
  },
  "http-status": {
    example: "404 或 5xx，留空查看全部",
    run(value) {
      const query = value
        .trim()
        .toLowerCase()
        .replace(/^([1-5])xx$/, "$1");
      return (
        statuses
          .filter((s) => (/^\d+$/.test(query) ? s.startsWith(query) : s.toLowerCase().includes(query)))
          .join("\n") || "未找到匹配的状态码。"
      );
    },
  },
  ascii: {
    fields: [
      action([
        ["dec", "十进制查询"],
        ["char", "字符查询"],
      ]),
    ],
    example: "65，留空查看全部",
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
        throw Error("请使用 ASCII 范围内的字符，最多 1024 个。");
      return (
        "十进制\tHEX\t二进制\t字符\n" +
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
    example: "名称\t数量\n苹果\t3",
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
        throw Error("请检查表格各行的列数。");
      if (action === "md") {
        const lines = rows.map(
          (row) =>
            "| " +
            row.map((cell) => cell.replaceAll("\\", "\\\\").replaceAll("|", "\\|")).join(" | ") +
            " |",
        );
        lines.splice(1, 0, "| " + "--- | ".repeat(rows[0].length).trimEnd());
        return { text: lines.join("\n"), filename: "表格.md" };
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
        filename: "表格.html",
      };
    },
  },
  subtitle: {
    example: "1\n00:00:01,000 --> 00:00:03,000\n你好",
    fields: [
      action([
        ["vtt", "转为 WebVTT"],
        ["srt", "转为 SRT"],
      ]),
      number("偏移（毫秒）", 0),
    ],
    run: subtitle,
  },
});
