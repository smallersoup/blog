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
    const ratings = (prefix) =>
      grades.map(
        (g) => counts.get(prefix + "-" + code.toLowerCase() + "-" + g) || 0,
      );
    let parts = ratings("vital");
    const fallback = (code === "CLS" || code === "INP") && !parts.some(Boolean);
    if (fallback) parts = ratings("snapshot");
    const total = parts.reduce((a, b) => a + b);
    const row = element("div", "", "vital");
    const title = element("div");
    title.append(
      element("b", code + " · " + label),
      element("small", "良好 " + threshold),
    );
    if (fallback && total)
      title.append(element("small", "页面内快照", "snapshot"));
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
const measuredAt = (r) => r.at.slice(0, 19).replace("T", " ");

function details(now, previous) {
  const box = element("div", "", "lab-detail");
  const meta = element("div", "", "lab-meta");
  meta.append(element("b", measuredAt(now) + " · " + now.score + " 分"));
  if (typeof now.revision === "string" && /^[a-f0-9]{40}$/.test(now.revision)) {
    const link = element("a", "版本 " + now.revision.slice(0, 9));
    link.href = "https://github.com/smallersoup/blog/commit/" + now.revision;
    link.rel = "noreferrer";
    link.target = "_blank";
    meta.append(link);
  }
  if (now.retried === true) meta.append(element("small", "自动复测通过"));
  box.append(meta);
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
    const diff = now.score - previous.score;
    const growth = now.bytes - previous.bytes;
    const slower = now.lcp - previous.lcp;
    const warn =
      diff <= -10 || (growth >= 30 * 1024 && growth >= previous.bytes * 0.2);
    const changes = [
      diff
        ? "评分" + (diff > 0 ? "提高 " : "下降 ") + Math.abs(diff) + " 分"
        : "评分持平",
      slower
        ? "LCP " + (slower > 0 ? "延长 " : "缩短 ") + Math.abs(slower) + " 毫秒"
        : "LCP 持平",
      growth
        ? "传输量" +
          (growth > 0 ? "增加 " : "减少 ") +
          Math.abs(growth).toLocaleString("zh-CN") +
          " 字节"
        : "传输量持平",
    ];
    box.append(
      element(
        "p",
        "较上次检测（" +
          measuredAt(previous) +
          "），" +
          changes.join("，") +
          (warn ? "。建议复测。" : "。"),
        warn ? "alert" : "",
      ),
    );
  }
  if (now.tips.length)
    box.append(element("p", "优化建议　" + now.tips.join("、") + "。"));
  return box;
}

function historyChart(rows, start, end, detail) {
  const panel = element("div", "", "lab-history");
  const chart = element("div", "", "lab-days");
  const readout = element("output");
  // Each bar represents the last successful run of a day. The picker also
  // exposes earlier runs, including releases just minutes apart.
  const daily = new Map(rows.map((r, i) => [r.date, i]));
  const buttons = new Map();
  const picker = element("select");
  picker.setAttribute("aria-label", "检测时间");
  for (let i = rows.length - 1; i >= 0; i--)
    picker.add(
      new Option(measuredAt(rows[i]) + " · " + rows[i].score + " 分", i),
    );
  picker.onchange = () => select(Number(picker.value));
  const describe = (r) =>
    r.date + " · " + r.score + " 分 · LCP " + seconds(r.lcp);
  function select(i) {
    const row = rows[i];
    picker.value = String(i);
    readout.textContent = describe(row);
    for (const [date, button] of buttons) {
      const active = date === row.date;
      button.setAttribute("aria-pressed", String(active));
      button.tabIndex = active ? 0 : -1;
    }
    detail.replaceChildren(details(row, rows[i - 1]));
  }
  for (let ms = start; ms <= end; ms += day) {
    const i = daily.get(localDate(ms));
    const r = rows[i];
    const cell = element(r ? "button" : "span");
    if (r) {
      const fill = element("i", "", badge(r.score));
      fill.style.height = Math.max(1, r.score) + "%";
      cell.title = describe(r);
      cell.setAttribute("aria-label", cell.title);
      cell.onfocus = () => {
        // Returning from the time picker must preserve an earlier run on this day.
        if (rows[Number(picker.value)].date !== r.date) select(i);
      };
      cell.onclick = () => select(i);
      buttons.set(r.date, cell);
      cell.append(fill);
    }
    chart.append(cell);
  }
  chart.onkeydown = (event) => {
    const days = [...buttons.values()];
    const index = days.indexOf(event.target);
    const next = {
      ArrowLeft: index - 1,
      ArrowRight: index + 1,
      Home: 0,
      End: days.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    days[next]?.focus();
  };
  const dates = element("div", "", "perf-heading");
  dates.append(
    element("small", localDate(start)),
    element("small", localDate(end)),
  );
  panel.append(readout, chart, dates);
  if (rows.length > 1) {
    const label = element("label", "检测时间", "lab-picker");
    label.append(picker);
    panel.append(label);
  }
  select(rows.length - 1);
  return panel;
}

let device = new URLSearchParams(location.search).get("device") === "desktop"
  ? "desktop" : "mobile";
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
    if (location.protocol !== "file:") {
      const url = new URL(location.href);
      url.searchParams.set("device", device);
      history.replaceState(null, "", url);
    }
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
    const detail = element("div");
    view.append(
      element("h3", name(now) + " · 评分趋势"),
      element("small", "柱形显示每天最后一次成绩，空白表示当天没有记录"),
      historyChart(
        rows,
        Math.max(
          start,
          Date.parse(localDate(end) + "T00:00:00+08:00") - 89 * day,
        ),
        end,
        detail,
      ),
    );
    const body = element("div", "", "lab-body");
    body.append(list, view);
    lab.replaceChildren(body, detail);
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
