// Each stream is independent. A blocked analytics endpoint must not hide the lab report.
const byId = (id) => document.getElementById(id);
const day = 86400000;
const localDate = (ms) => new Date(ms + 8 * 3600000).toISOString().slice(0, 10);
const percent = (n, total) => ((100 * n) / total).toFixed(1) + "%";
const grades = ["good", "needs-improvement", "poor"];
const gradeNames = ["良好", "需改进", "较差"];
const measures = [
  ["LCP", "主要内容加载", "≤ 2.5 秒"],
  ["INP", "交互响应", "≤ 200 毫秒"],
  ["CLS", "布局偏移", "≤ 0.1"],
  ["FCP", "首次内容绘制", "≤ 1.8 秒"],
  ["TTFB", "首字节等待", "≤ 800 毫秒"],
];
const element = (tag, text = "", className = "") => {
  const item = document.createElement(tag);
  item.className = className;
  item.textContent = text;
  return item;
};

function showVitals(events) {
  const target = byId("vitals");
  if (
    !Array.isArray(events) ||
    events.some(
      (r) => typeof r?.x !== "string" || !Number.isSafeInteger(r.y) || r.y < 0,
    )
  )
    throw Error("Invalid counts");
  if (events.length >= 500) {
    target.textContent =
      "事件排行可能已截断，无法判断占比。请缩小时间或页面范围。";
    return;
  }
  const counts = new Map(events.map(({ x, y }) => [x, y]));
  const rows = [];
  for (const [code, label, threshold] of measures) {
    const parts = grades.map(
      (g) => counts.get("vital-" + code.toLowerCase() + "-" + g) || 0,
    );
    const total = parts.reduce((a, b) => a + b);
    const row = element("div", "", "vital");
    const title = element("div");
    title.append(
      element("b", code + " · " + label),
      element("small", "良好 " + threshold),
    );
    row.append(title);
    if (!total) {
      row.append(
        element("small", code === "INP" ? "等待有效交互" : "暂无样本"),
      );
    } else {
      const values = element("div");
      const bar = element("div", "", "distribution");
      const info = parts.map(
        (n, i) => gradeNames[i] + " " + n + " 次（" + percent(n, total) + "）",
      );
      bar.setAttribute("role", "img");
      bar.setAttribute("aria-label", info.join("，"));
      bar.title = info.join(" · ");
      for (const count of parts) {
        const fraction = element("i");
        fraction.style.flexGrow = count;
        bar.append(fraction);
      }
      values.append(
        bar,
        element(
          "small",
          parts.map((n, i) => gradeNames[i] + " " + n).join(" · "),
        ),
      );
      const summary = element("div");
      summary.append(
        element("b", percent(parts[0], total) + " 良好"),
        element("small", total.toLocaleString("zh-CN") + " 次"),
      );
      row.append(values, summary);
    }
    rows.push(row);
  }
  if (!rows.some((row) => row.children.length === 3)) {
    target.textContent =
      "该范围内还没有 Web Vitals 样本。数据从采集上线后开始累积。";
    return;
  }
  target.replaceChildren(...rows);
}

const seconds = (n) => (n / 1000).toFixed(2) + " 秒";
const size = (n) => (n / 1024).toFixed(1) + " KiB";
const badge = (score) =>
  score >= 90 ? "good" : score >= 50 ? "middle" : "poor";
function details(now, previous) {
  const box = element("div", "", "lab-detail");
  const metrics = element("div", "", "lab-metrics");
  for (const [label, value] of [
    ["LCP", seconds(now.lcp)],
    ["FCP", seconds(now.fcp)],
    ["TBT", Math.round(now.tbt) + " 毫秒"],
    ["CLS", Number(now.cls.toFixed(4))],
    ["请求", now.requests + " 次"],
    ["总传输量", size(now.bytes)],
    ["JS", size(now.js)],
    ["CSS", size(now.css)],
    ["图片", size(now.images)],
  ]) {
    const stat = element("div");
    stat.append(element("small", label), element("b", value));
    metrics.append(stat);
  }
  box.append(metrics);
  if (previous) {
    const diff = previous.score - now.score;
    const growth = now.bytes - previous.bytes;
    const warnings = [];
    if (diff >= 10) warnings.push("评分下降 " + diff + " 分");
    if (growth >= 30 * 1024 && growth >= previous.bytes * 0.2)
      warnings.push("传输量增加 " + size(growth));
    if (warnings.length)
      box.append(
        element(
          "p",
          "较 " +
            previous.date +
            " 的上次检测，" +
            warnings.join("，") +
            "。建议复测。",
          "alert",
        ),
      );
  }
  if (now.tips.length)
    box.append(element("p", "优化建议　" + now.tips.join("、") + "。"));
  return box;
}

function historyChart(rows, start, end) {
  const panel = element("div", "", "lab-history");
  const chart = element("div", "", "lab-days");
  const readout = element("output");
  const index = new Map(rows.map((r) => [r.date, r]));
  const latest = rows.at(-1);
  const describe = (r) =>
    r.date + " · " + r.score + " 分 · LCP " + seconds(r.lcp);
  readout.textContent = describe(latest);
  for (let ms = start; ms <= end; ms += day) {
    const r = index.get(localDate(ms));
    const cell = element(r ? "button" : "span");
    if (r) {
      const fill = element("i", "", badge(r.score));
      fill.style.height = Math.max(1, r.score) + "%";
      cell.setAttribute("aria-label", describe(r));
      cell.onfocus =
        cell.onpointerenter =
        cell.onclick =
          () => {
            readout.textContent = describe(r);
          };
      cell.append(fill);
    }
    chart.append(cell);
  }
  const dates = element("div", "", "perf-heading");
  dates.append(
    element("small", localDate(start)),
    element("small", localDate(end)),
  );
  panel.append(readout, chart, dates);
  return panel;
}

let device = "mobile";
let selected = "";
function showLab(data, { start, end, path, labels }) {
  if (data?.version !== 1 || !Array.isArray(data.samples))
    throw Error("Invalid history");
  const lab = byId("lab");
  const titles = { ...labels, "/": "博客首页" };
  const samples = data.samples.filter(
    (r) =>
      Object.hasOwn(titles, r.path) ||
      /^\/(?:posts|tools)\/[\w-]+\/$/.test(r.path),
  );
  function draw() {
    for (const b of document.querySelectorAll("[data-device]"))
      b.setAttribute("aria-pressed", String(b.dataset.device === device));
    const groups = new Map();
    for (const sample of samples) {
      const ms = Date.parse(sample.at);
      if (
        sample.device !== device ||
        (path && sample.path !== path) ||
        !(ms >= start && ms <= end)
      )
        continue;
      if (!groups.has(sample.path)) groups.set(sample.path, []);
      groups.get(sample.path).push(sample);
    }
    if (!groups.size) {
      lab.textContent =
        path && !samples.some((r) => r.path === path)
          ? "此页未纳入每日检测。选择全站可查看已检测页面。"
          : "所选时段暂无模拟检测记录。可扩大日期范围或查看下方检测记录。";
      return;
    }
    const latest = [...groups.values()]
      .map((rows) => rows.sort((a, b) => a.at.localeCompare(b.at)).at(-1))
      .sort((a, b) => b.lcp - a.lcp);
    if (!groups.has(selected)) selected = latest[0].path;
    const name = (r) => titles[r.path] || r.path;
    const list = element("div", "", "lab-list");
    list.append(element("h3", "主要内容加载耗时 · 从慢到快"));
    for (const r of latest) {
      const item = element("button", "", "lab-item");
      item.setAttribute("aria-pressed", String(r.path === selected));
      item.title = name(r);
      const label = element("span", name(r));
      item.append(
        element("b", r.score + " 分", badge(r.score)),
        label,
        element("small", seconds(r.lcp)),
      );
      item.onclick = () => {
        selected = r.path;
        draw();
        lab
          .querySelector(".lab-item[aria-pressed=true]")
          .focus({ preventScroll: true });
      };
      list.append(item);
    }
    const rows = groups.get(selected),
      now = rows.at(-1);
    const view = element("div", "", "lab-plot");
    view.append(
      element("h3", name(now) + " · 评分趋势"),
      element(
        "small",
        "最近检测 " +
          now.at.slice(0, 16).replace("T", " ") +
          " · 空白表示当天没有记录",
      ),
      historyChart(
        rows,
        Math.max(
          start,
          Date.parse(localDate(end) + "T00:00:00+08:00") - 89 * day,
        ),
        end,
      ),
    );
    const body = element("div", "", "lab-body");
    body.append(list, view);
    lab.replaceChildren(body, details(now, rows.at(-2)));
    if (end - Date.parse(now.at) > 2 * day)
      lab.prepend(
        element("p", "该页最近一次成功检测距所选结束时间已超过两天。", "alert"),
      );
  }
  for (const b of document.querySelectorAll("[data-device]"))
    b.onclick = () => {
      device = b.dataset.device;
      draw();
    };
  draw();
}

export async function showPerformance(options) {
  const { current, events, signal } = options;
  for (const b of document.querySelectorAll("[data-device]")) {
    b.onclick = null;
    b.disabled = true;
    b.setAttribute("aria-pressed", String(b.dataset.device === device));
  }
  byId("vitals").textContent = "正在读取 Umami 分级统计…";
  byId("lab").textContent = "正在读取线上检测记录…";
  await Promise.all([
    events()
      .then((data) => {
        if (current()) showVitals(data);
      })
      .catch(() => {
        if (current())
          byId("vitals").textContent = "Umami 分级统计暂时不可用，请稍后刷新。";
      }),
    fetch("./performance.json", { cache: "no-store", signal })
      .then(async (response) => {
        if (!response.ok) throw Error("History unavailable");
        const data = await response.json();
        if (!current()) return;
        showLab(data, options);
        for (const b of document.querySelectorAll("[data-device]"))
          b.disabled = false;
      })
      .catch(() => {
        if (current())
          byId("lab").textContent =
            "检测记录暂时不可用，请稍后刷新或查看下方检测记录。";
      }),
  ]);
}
