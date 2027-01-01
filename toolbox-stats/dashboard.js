const el = (id) => document.getElementById(id);
const tools = el("tool");
const api = "https://gateway-us.umami.is/api/";
async function readJson(path, signal, headers = {}) {
  const response = await fetch(api + path, {
    signal,
    headers,
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
  if (!response.ok) throw new Error("Umami " + response.status);
  return response.json();
}
const labels = {
  "/tools/": "工具箱首页",
  "/tools/feedback/": "工具反馈",
  "/en/tools/": "工具箱首页 · EN",
};
// Keep article UV deduplication in Umami, including columns with custom URLs.
const articlesPath = /^\/(en\/)?(posts|ios|aigc)\//;
const articleScope = "re." + articlesPath.source.replaceAll("\\/", "/");
const sectionOf = (path) =>
  articlesPath.test(path) ? "posts" : path?.match(/^\/(?:en\/)?(tools)\//)?.[1];
let pending;
function node(tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
}
function rows(id, items, links = false) {
  el(id).replaceChildren();
  if (!items) return el(id).append(node("p", "数据不可用"));
  if (!items.length) el(id).append(node("p", "此时段暂无记录"));
  for (const { x, y } of items) {
    const row = document.createElement("div");
    row.className = "row";
    const label = node("span", x);
    if (links && Object.hasOwn(labels, x)) {
      const link = node("a", labels[x]);
      link.href =
        "?" +
        new URLSearchParams({
          ...Object.fromEntries(new URLSearchParams(location.search)),
          path: x,
          tab: sectionOf(x),
        });
      label.replaceChildren(link);
    }
    row.append(label, node("b", y));
    el(id).append(row);
  }
}
function attachPicker(select, searchable) {
  const name = select.getAttribute("aria-label");
  const wrapper = document.createElement("div");
  wrapper.className = "picker";
  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "trigger";
  trigger.id = select.id + "-trigger";
  trigger.setAttribute("aria-haspopup", "listbox");
  trigger.setAttribute("aria-expanded", "false");
  const caption = document.createElement("span");
  trigger.append(caption);
  const panel = document.createElement("div");
  panel.className = "popover";
  panel.hidden = true;
  const list = document.createElement("div");
  list.id = select.id + "-options";
  list.setAttribute("role", "listbox");
  list.setAttribute("aria-label", name);
  trigger.setAttribute("aria-controls", list.id);
  const input = document.createElement("input");
  if (searchable) {
    input.type = "search";
    input.placeholder = "搜索标题、关键词、拼音或英文名";
    input.setAttribute("aria-label", "搜索页面");
    input.setAttribute("role", "combobox");
    input.setAttribute("aria-expanded", "true");
    input.setAttribute("aria-controls", list.id);
    input.autocomplete = "off";
    panel.append(input);
  } else {
    list.tabIndex = -1;
  }
  const focusTarget = searchable ? input : list;
  if (searchable) input.setAttribute("enterkeyhint", "search");
  const empty = node("p", "没有匹配的页面，试试其他关键词");
  empty.setAttribute("role", "status");
  panel.append(list, empty);
  wrapper.append(trigger, panel);
  select.hidden = true;
  select.after(wrapper);

  let keywords = {};
  let active;
  function sync() {
    caption.textContent = select.selectedOptions[0].label;
    trigger.setAttribute("aria-label", name + "，" + caption.textContent);
  }
  function highlight(item) {
    active?.classList.remove("active");
    active = item;
    if (!active) return focusTarget.removeAttribute("aria-activedescendant");
    active.classList.add("active");
    focusTarget.setAttribute("aria-activedescendant", active.id);
    active.scrollIntoView({ block: "nearest" });
  }
  function score(option, query) {
    if (!query) return 1;
    const key = option.value.split("/").at(-2) || "";
    const label = option.label.toLowerCase();
    if (query === key || query === label) return 6;
    if (keywords[key]?.toLowerCase().split(/\s+/).includes(query)) return 5;
    if (label.startsWith(query) || key.startsWith(query)) return 4;
    if (label.includes(query) || option.value.includes(query)) return 3;
    const text = [label, key, keywords[key], catalog[option.value]?.join(" ")]
      .join(" ")
      .toLowerCase();
    return query.split(/\s+/).every((term) => text.includes(term)) ? 2 : 0;
  }
  function render() {
    const query = input.value.normalize("NFKC").trim().toLowerCase();
    const matches = Array.from(select.options)
      .map((option) => ({ option, rank: score(option, query) }))
      .filter((item) => item.rank)
      .sort((a, b) => b.rank - a.rank);
    list.replaceChildren(
      ...matches.map(({ option }) => {
        const row = node("div", option.label);
        row.id = list.id + "-" + option.index;
        row.dataset.index = option.index;
        row.setAttribute("role", "option");
        row.setAttribute("aria-selected", String(option.selected));
        return row;
      }),
    );
    empty.hidden = matches.length > 0;
    highlight(
      query
        ? list.firstElementChild
        : list.querySelector("[aria-selected=true]"),
    );
  }
  function fitList() {
    if (panel.hidden) return;
    const viewport = window.visualViewport;
    const bottom = viewport
      ? viewport.offsetTop + viewport.height
      : innerHeight;
    const available = bottom - list.getBoundingClientRect().top - 18;
    list.style.maxHeight = Math.min(320, Math.max(86, available)) + "px";
  }
  window.visualViewport?.addEventListener("resize", fitList);
  window.visualViewport?.addEventListener("scroll", fitList);
  function close(restore) {
    panel.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    if (restore) trigger.focus({ preventScroll: true });
  }
  function open() {
    input.value = "";
    panel.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    fitList();
    render();
    focusTarget.focus();
  }
  function choose(row) {
    if (!row) return;
    close(true);
    const index = Number(row.dataset.index);
    if (select.selectedIndex === index) return;
    select.selectedIndex = index;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  }
  trigger.onclick = () => (panel.hidden ? open() : close(true));
  input.oninput = render;
  list.onclick = (event) => choose(event.target.closest("[role=option]"));
  wrapper.onkeydown = (event) => {
    if (event.isComposing) return;
    const key = event.key;
    if (panel.hidden) {
      if (key === "ArrowDown" || key === "ArrowUp") {
        event.preventDefault();
        open();
      }
      return;
    }
    if (!["Escape", "Enter", "ArrowDown", "ArrowUp"].includes(key)) return;
    event.preventDefault();
    if (key === "Escape") return close(true);
    if (key === "Enter") return choose(active);
    highlight(
      key === "ArrowDown"
        ? active?.nextElementSibling || list.firstElementChild
        : active?.previousElementSibling || list.lastElementChild,
    );
  };
  function dismiss(event) {
    if (!panel.hidden && !wrapper.contains(event.target)) close(false);
  }
  document.addEventListener("pointerdown", dismiss);
  document.addEventListener("focusin", dismiss);
  select.addEventListener("change", sync);
  sync();
  if (searchable && location.protocol !== "file:") {
    for (const file of ["search-pinyin", "search-aliases"]) {
      fetch("/tools/" + file + ".json")
        .then((response) => response.json())
        .then((data) => {
          for (const [key, value] of Object.entries(data))
            keywords[key] = [keywords[key], value].join(" ");
          if (!panel.hidden && input.value) render();
        })
        .catch(() => {
          input.placeholder = "搜索页面或英文名";
        });
    }
  } else if (searchable) input.placeholder = "搜索页面或英文名";
}
const initial = new URLSearchParams(location.search);
const day = 86400000,
  hour = 3600000,
  offset = 8 * hour;
const date = (t) => new Date(t + offset).toISOString().slice(0, 10);
const clock = (t) =>
  new Date(t + offset).toISOString().slice(0, 16).replace("T", " ");
const midnight = (d) => Date.parse(d + "T00:00:00+08:00");
const valid = (n) => Number.isFinite(n) && n >= 0;
const format = (n) => n.toLocaleString("zh-CN", { maximumFractionDigits: 1 });
const period = el("period");
const comparison = el("comparison");
const catalog = Object.create(null);
const pages = Object.create(null);
let catalogReady = false;
let tab = ["all", "tools", "posts", "performance", "health"].includes(initial.get("tab"))
  ? initial.get("tab")
  : sectionOf(initial.get("path")) || "all";

for (const select of [period, comparison]) {
  if ([...select.options].some((o) => o.value === initial.get(select.id)))
    select.value = initial.get(select.id);
}
for (const id of ["from", "to"]) {
  el(id).max = date(Date.now());
  el(id).value =
    initial.get(id) || date(Date.now() - (id === "from" ? 29 : 0) * day);
}

function lastYear(t) {
  const [y, m, d] = date(t).split("-").map(Number);
  const lastDay = new Date(Date.UTC(y - 1, m, 0)).getUTCDate();
  return (
    Date.UTC(y - 1, m - 1, Math.min(d, lastDay)) -
    offset +
    (t - midnight(date(t)))
  );
}

// Keep equal local clock times even when today's totals are incomplete.
function interval() {
  const now = Date.now(),
    today = midnight(date(now));
  const custom = period.value === "custom";
  el("range").hidden = !custom;
  const start = custom
    ? midnight(el("from").value)
    : today -
      day * { today: 0, yesterday: 1, 7: 6, 30: 29, 90: 89 }[period.value];
  const last = custom
    ? midnight(el("to").value)
    : period.value === "yesterday"
      ? today - day
      : today;
  if (!(start <= last && last <= today && last - start < 366 * day))
    throw Error("请选择有效日期，最多 366 天，结束日期不能晚于今天");
  const end = Math.min(now, last + day - 1);
  const year = tab !== "performance" && comparison.value === "year";
  const duration = last - start + day;
  const baseline = year ? lastYear(start) : start - duration;
  const baselineEnd = year ? lastYear(end) : end - duration;
  if (baselineEnd >= start) throw Error("请选择不超过一个自然年的同比范围");
  return {
    start,
    end,
    baseline,
    baselineEnd,
    hourly: start === last,
    year,
  };
}

function trend(current, prior, { start, end, baseline, hourly, year }) {
  const size = hourly ? 13 : 10;
  const key = (t) => clock(t).slice(0, size);
  const step = hourly ? hour : day;
  el("dates").replaceChildren(
    node("small", key(start)),
    node("small", key(end)),
  );
  const render = () => {
    const metric = el("series").value;
    const points = (series) =>
      Array.isArray(series?.[metric])
        ? new Map(
            series[metric]
              .filter((p) => typeof p?.x === "string" && valid(p.y))
              .map((p) => [p.x.slice(0, size).replace("T", " "), p.y]),
          )
        : null;
    const now = points(current),
      before = points(prior);
    const plot = el("trend");
    plot.replaceChildren();
    el("baseline").textContent =
      (year ? "去年同期" : "上期") + (before ? "" : " · 不可用");
    if (!now) return (el("point").textContent = "趋势不可用");
    const max = Math.max(1, ...now.values(), ...(before?.values() || []));
    for (let t = start; t <= end; t += step) {
      const k = key(t),
        b = key(year ? lastYear(t) : baseline + t - start);
      const bar = node("button", "");
      bar.className = "bar";
      const value = now.get(k) ?? 0,
        prev = before?.get(b) ?? 0;
      for (const n of before ? [value, prev] : [value]) {
        const column = node("i", "");
        column.style.height = (n ? Math.max(2, (134 * n) / max) : 0) + "px";
        bar.append(column);
      }
      bar.title =
        k +
        " · " +
        format(value) +
        (before ? "　" + b + " · " + format(prev) : "");
      bar.setAttribute("aria-label", bar.title);
      bar.onmouseenter =
        bar.onfocus =
        bar.onclick =
          () => (el("point").textContent = bar.title);
      plot.append(bar);
    }
    el("point").textContent = plot.lastChild.title;
    el("plot").scrollLeft = plot.scrollWidth;
  };
  el("series").onchange = render;
  render();
}

function change(n, b) {
  if (!valid(n) || !valid(b)) return "不可用";
  if (!b) return n ? "新增" : "持平";
  return (n > b ? "+" : "") + ((n / b - 1) * 100).toFixed(1) + "%";
}
function totals(current, previous, year) {
  const metrics = (s) => {
    const perVisit = (n) => (s?.visits > 0 && valid(n) ? n / s.visits : null);
    return [
      s?.pageviews,
      s?.visitors,
      s?.visits,
      perVisit(s?.pageviews),
      s?.visits > 0 && valid(s.bounces) ? (100 * s.bounces) / s.visits : null,
      perVisit(s?.totaltime),
    ];
  };
  const before = metrics(previous);
  el("totals").replaceChildren(
    ...metrics(current).map((value, i) => {
      const card = node(
        "section",
        [
          "浏览量 PV",
          "访客 UV",
          "访问次数",
          "每次访问页数",
          "跳出率",
          "平均访问时长",
        ][i],
      );
      const suffix = ["", "", "", "", "%", " 秒"][i];
      const display = (n) =>
        !valid(n) ? "不可用" : (i < 3 ? format(n) : n.toFixed(1)) + suffix;
      const delta = node(
        "small",
        (year ? "同比 " : "环比 ") + change(value, before[i]),
      );
      if (valid(before[i]) && valid(value) && before[i] !== value)
        delta.dataset.change = value > before[i] ? "up" : "down";
      card.append(node("strong", display(value)), delta);
      card.title = (year ? "去年同期 " : "上期 ") + display(before[i]);
      return card;
    }),
  );
}
function normalize(path) {
  try {
    return decodeURIComponent(path).replace(/\/?$/, "/");
  } catch {
    return path;
  }
}

function contentReview(keys, now, complete, ambiguous) {
  el("review").parentElement.hidden = tab === "tools";
  const candidates = keys.filter((x) => pages[x]?.published);
  const yearAgo = Date.now() - 365 * day;
  const outdated = (x) =>
    pages[x].updated > 0 && pages[x].updated * 1000 < yearAgo;
  const review = candidates.filter((x) => outdated(x) || !pages[x].description);
  review.sort(
    (a, b) =>
      (now?.get(b) || 0) - (now?.get(a) || 0) ||
      pages[a].updated - pages[b].updated,
  );
  el("review-note").textContent = candidates.length
    ? "按当前文章信息，" +
      candidates.filter(outdated).length +
      " 篇超过一年未更新，" +
      candidates.filter((x) => !pages[x].description).length +
      " 篇未填写摘要或描述。"
    : "文章信息不可用";
  rows(
    "review",
    candidates.length
      ? review.map((x) => ({
          x,
          y: [
            complete
              ? (ambiguous.has(x) ? "≥ " : "") + format(now.get(x) ?? 0) + " UV"
              : "",
            outdated(x) ? date(pages[x].updated * 1000) : "",
            pages[x].description ? "" : "缺描述",
          ]
            .filter(Boolean)
            .join(" · "),
        }))
      : null,
    true,
  );
}

function rankings(data, prior, path, end) {
  // UV counts for aliases cannot be added without counting some visitors twice.
  const map = (list, duplicates) => {
    if (!list) return null;
    const unique = new Map();
    for (const { x, y } of list) {
      const key = normalize(x);
      if (unique.has(key)) duplicates.add(key);
      unique.set(key, Math.max(unique.get(key) ?? 0, y));
    }
    return unique;
  };
  const ambiguous = new Set(),
    previousAliases = new Set();
  const now = map(data, ambiguous),
    old = map(prior, previousAliases);
  const complete = data?.length < 500 && prior?.length < 500;
  const keys = Object.keys(catalog).filter(
    (x) =>
      x !== "/tools/feedback/" &&
      (!path || x === path) &&
      (tab === "all" || sectionOf(x) === tab),
  );
  contentReview(keys, now, data?.length < 500, ambiguous);
  const comparable = (x) => !ambiguous.has(x) && !previousAliases.has(x);
  el("alias-note").hidden = keys.every(comparable);
  const items = keys
    .filter((x) => now?.get(x) > 0)
    .map((x) => ({ x, y: now.get(x) }))
    .sort((a, b) => b.y - a.y)
    .map(({ x, y }) => ({ x, y: (ambiguous.has(x) ? "≥ " : "") + format(y) }));
  for (const id of ["posts", "tools"]) {
    el(id).parentElement.hidden = tab !== "all" && tab !== id;
    rows(
      id,
      now && catalogReady ? items.filter((r) => sectionOf(r.x) === id) : null,
      true,
    );
  }
  const deltas = keys.filter(comparable).map((x) => ({
    x,
    current: now?.get(x) ?? 0,
    previous: old?.get(x) ?? 0,
  }));
  for (const [id, sign] of [
    ["growth", 1],
    ["decline", -1],
  ]) {
    const ranked = deltas
      .filter((r) => sign * (r.current - r.previous) > 0)
      .sort(
        (a, b) => sign * (b.current - b.previous - (a.current - a.previous)),
      )
      .map(({ x, current, previous }) => ({
        x,
        y:
          format(previous) +
          " → " +
          format(current) +
          " · " +
          change(current, previous),
      }));
    rows(id, complete && catalogReady ? ranked : null, true);
    if (data?.length >= 500 || prior?.length >= 500)
      el(id).textContent = "排行可能截断，无法比较";
  }
  el("zero").parentElement.hidden = tab === "tools" || !!path;
  rows(
    "zero",
    data?.length < 500 && Object.keys(pages).length
      ? keys
          .filter(
            (x) =>
              sectionOf(x) === "posts" &&
              pages[x]?.published * 1000 <= end &&
              !now.get(x),
          )
          .map((x) => ({ x, y: 0 }))
      : null,
    true,
  );
  if (data?.length >= 500) el("zero").textContent = "排行可能截断，无法判断";
}

function interactions(events, priorEvents, current, previous, year) {
  const names = {
    "article-end": "到达正文末尾",
    "tool-convert": "转换成功",
    "tool-copy": "复制",
    "tool-download": "发起下载",
    "tool-favorite": "新增收藏",
    "tool-search": "工具搜索",
  };
  // Only a complete set of event totals can establish that an event was absent.
  const counts = (list) =>
    list && list.length < 500 ? new Map(list.map(({ x, y }) => [x, y])) : null;
  const now = counts(events),
    before = counts(priorEvents);
  const keys = Object.keys(names).filter(
    (key) =>
      (tab === "all" || (key === "article-end" ? "posts" : "tools") === tab) &&
      (now?.has(key) || before?.has(key)),
  );
  rows(
    "events",
    now && keys.map((key) => ({ x: names[key], y: format(now.get(key) ?? 0) })),
  );
  el("event-note").textContent =
    tab === "tools"
      ? "首页收藏归入工具箱首页。"
      : "到达正文末尾每次打开最多记录一次，无法据此判断是否读完全文。";
  function result(label, value, prior, delta) {
    const row = node("div", "");
    row.className = "row";
    const name = node("span", label),
      amount = node("b", value);
    if (prior !== undefined) {
      name.append(node("small", (year ? "去年同期 " : "上期 ") + prior));
      amount.append(node("small", (year ? "同比 " : "环比 ") + delta));
    }
    row.append(name, amount);
    return row;
  }
  const perHundred = (map, views, key) =>
    map && valid(views) && views > 0
      ? (100 * (map.get(key) ?? 0)) / views
      : null;
  const display = (n) => (valid(n) ? n.toFixed(1) : "不可用");
  const frequency = el("frequency");
  frequency.replaceChildren();
  if (!now) frequency.append(node("p", "事件数据不完整，无法计算"));
  else if (!keys.length) frequency.append(node("p", "此时段暂无记录"));
  else
    for (const key of keys) {
      const rate = perHundred(now, current?.pageviews, key),
        prior = perHundred(before, previous?.pageviews, key);
      frequency.append(
        result(names[key], display(rate), display(prior), change(rate, prior)),
      );
    }

  const outcomes = el("outcomes");
  outcomes.replaceChildren();
  for (const [prefix, label] of [
    ["site", "博客搜索"],
    ["tool", "工具搜索"],
  ]) {
    if (
      (tab === "tools" && prefix === "site") ||
      (tab === "posts" && prefix === "tool")
    )
      continue;
    const panel = node("div", "");
    panel.append(node("h3", label));
    const searches = (map) => {
      const [opened, empty, dismiss] = ["open", "empty", "dismiss"].map(
        (name) => map?.get(prefix + "-search-" + name) ?? 0,
      );
      return { opened, empty, dismiss, total: opened + empty + dismiss };
    };
    const { opened, empty, dismiss, total } = searches(now);
    if (!now) panel.append(node("p", "事件数据不完整，无法计算"));
    else if (!total) panel.append(node("p", "此时段还没有搜索结果记录"));
    else {
      const value = (n) => format(n) + " · " + display((100 * n) / total) + "%";
      const old = searches(before);
      const prior = old.total ? (100 * old.empty) / old.total : null;
      const rate = (100 * empty) / total;
      const delta = valid(prior)
        ? (rate > prior ? "+" : "") + (rate - prior).toFixed(1) + " 个百分点"
        : "不可用";
      panel.append(
        result("打开结果", value(opened)),
        result(
          "无匹配",
          value(empty),
          valid(prior) ? display(prior) + "%" : "不可用",
          delta,
        ),
        result("有结果未打开", value(dismiss)),
      );
    }
    outcomes.append(panel);
  }
}

async function connect(signal) {
  const share = await readJson("share/h5GReomkOf4fsBGd", signal);
  const headers = {
    "x-umami-share-context": String(share.shareType),
    "x-umami-share-token": share.token,
  };
  const site = "websites/" + encodeURIComponent(share.websiteId) + "/";
  return (query) => readJson(site + query, signal, headers);
}

async function refresh() {
  pending?.abort();
  const controller = (pending = new AbortController());
  const { signal } = controller;
  const timer = setTimeout(() => controller.abort(), 20000);
  el("report").hidden = true;
  el("performance").hidden = true;
  el("health").hidden = true;
  el("status").textContent =
    tab === "performance" ? "正在读取性能数据…" : "正在读取 Umami…";
  try {
    if (tab === "health") {
      if (location.protocol !== "file:")
        history.replaceState(null, "", "?tab=health");
      el("status").textContent = "各项检查独立更新，显示最近一次结果。";
      const { showHealth } = await import("./health.js?v=3");
      if (pending !== controller) return;
      el("health").hidden = false;
      return await showHealth(signal, () => pending === controller);
    }
    const range = interval();
    const { start, end, baseline, baselineEnd, hourly, year } = range;
    const path = tools.value;
    const filter = path || (tab === "posts" ? articleScope : tab === "tools" ? "c./tools/" : "");
    const params = new URLSearchParams({
      tab,
      path,
      period: period.value,
      comparison: comparison.value,
    });
    if (period.value === "custom")
      for (const id of ["from", "to"]) params.set(id, el(id).value);
    if (tab === "performance") {
      params.delete("comparison");
      if (new URLSearchParams(location.search).get("device") === "desktop")
        params.set("device", "desktop");
    }
    if (location.protocol !== "file:")
      history.replaceState(null, "", "?" + params);
    if (tab === "performance") {
      const { showPerformance } = await import("./performance.js?v=3");
      if (pending !== controller) return;
      el("status").textContent =
        date(start) +
        " 至 " +
        clock(end) +
        " · " +
        tools.selectedOptions[0].label;
      el("performance").hidden = false;
      return await showPerformance({
        start,
        end,
        path,
        labels,
        signal,
        current: () => pending === controller,
        events: async () => {
          const query = new URLSearchParams({
            startAt: start,
            endAt: end,
            type: "event",
            limit: 500,
          });
          if (path) query.set("path", path);
          const request = await connect(signal);
          return request("metrics?" + query);
        },
      });
    }
    const request = await connect(signal);
    const cache = new Map();
    function get(metric, scope = filter, previous = false) {
      const query = new URLSearchParams({
        startAt: previous ? baseline : start,
        endAt: previous ? baselineEnd : end,
      });
      if (scope) query.set("path", scope);
      let endpoint = metric;
      if (metric === "pageviews") {
        query.set("unit", hourly ? "hour" : "day");
        query.set("timezone", "Asia/Shanghai");
      } else if (metric !== "stats") {
        endpoint = "metrics";
        query.set("type", metric);
        query.set("limit", "500");
      }
      const url = endpoint + "?" + query;
      if (!cache.has(url))
        cache.set(
          url,
          request(url)
            .then((data) => {
              if (
                endpoint === "metrics" &&
                (!Array.isArray(data) ||
                  data.some((r) => typeof r?.x !== "string" || !valid(r.y)))
              )
                return null;
              return data;
            })
            .catch(() => null),
        );
      return cache.get(url);
    }
    const [
      current,
      previous,
      series,
      priorSeries,
      paths,
      prior,
      all,
      articles,
      utilities,
      events,
      priorEvents,
      refs,
      ...groups
    ] = await Promise.all([
      get("stats"),
      get("stats", filter, true),
      get("pageviews"),
      get("pageviews", filter, true),
      get("path"),
      get("path", filter, true),
      get("stats", ""),
      get("stats", articleScope),
      get("stats", "c./tools/"),
      get("event"),
      get("event", filter, true),
      get("referrer"),
      get("country"),
      get("browser"),
      get("device"),
    ]);
    if (pending !== controller) return;
    el("report").hidden = false;
    totals(current, previous, year);
    trend(series, priorSeries, range);
    rankings(paths, prior, path, end);
    rows(
      "share",
      [articles, utilities].map((s, i) => ({
        x: i ? "工具" : "文章",
        y:
          all?.pageviews && valid(s?.pageviews)
            ? ((100 * s.pageviews) / all.pageviews).toFixed(1) + "%"
            : "不可用",
      })),
    );
    ["country", "browser", "devices"].forEach((id, i) => rows(id, groups[i]));
    rows("sources", refs);
    rows(
      "engines",
      refs?.filter((r) =>
        /(^|\.)(google\.[a-z.]+|baidu\.com|bing\.com|sogou\.com|so\.com|duckduckgo\.com|yahoo\.com|yandex\.ru)$/i.test(
          r.x,
        ),
      ),
    );
    interactions(events, priorEvents, current, previous, year);
    const span = (a, b) => date(a) + " 至 " + clock(b);
    el("status").textContent =
      span(start, end) +
      " · " +
      (year ? "同比 " : "环比 ") +
      span(baseline, baselineEnd) +
      (!catalogReady ? " · 目录不可用" : "") +
      (!current ? " · 汇总不可用" : "") +
      (signal.aborted ? " · 部分请求超时" : "");
  } catch (error) {
    if (pending === controller) {
      el("report").hidden = true;
      el("status").textContent = tab === "health"
        ? "巡检模块加载失败，请检查网络后刷新。"
        : error.message.startsWith("请选择")
        ? error.message
        : tab === "performance"
          ? "性能模块加载失败，请检查网络后刷新。"
          : "读取失败，请检查网络和 Umami 分享链接后刷新。";
    }
  } finally {
    clearTimeout(timer);
  }
}
let ready;
async function selectTab(id, path = "") {
  tab = id;
  for (const b of document.querySelectorAll("[data-tab]"))
    b.setAttribute("aria-pressed", String(b.dataset.tab === id));
  document.querySelector("form").hidden = id === "health";
  if (id === "health") {
    el("range").hidden = true;
    return refresh();
  }
  if (!ready) {
    pending?.abort();
    el("health").hidden = true;
    el("status").textContent = "正在读取页面目录…";
    ready = init();
  }
  await ready;
  if (tab !== id) return;
  tools.replaceChildren(
    new Option(
      {
        all: "全站",
        posts: "全部文章",
        tools: "全部工具箱页面",
        performance: "全站",
      }[tab],
      "",
    ),
  );
  const ordered = Object.entries(labels).sort(
    ([a], [b]) => Number(a.startsWith("/en/")) - Number(b.startsWith("/en/")),
  );
  if (id === "performance") tools.add(new Option("博客首页", "/"));
  for (const [key, title] of ordered)
    if (id === "performance" || sectionOf(key) === id)
      tools.add(new Option(title, key));
  if (path && [...tools.options].some((o) => o.value === path))
    tools.value = path;
  tools.nextElementSibling.hidden = id === "all";
  comparison.nextElementSibling.hidden = id === "performance";
  tools.dispatchEvent(new Event("change"));
}

async function init() {
  try {
    const [index, inventory] = await Promise.all(
      ["./catalog.json", "./pages.json"].map((url) =>
        fetch(url, { signal: AbortSignal.timeout?.(8000) })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ),
    );
    const source = Object.create(null);
    for (const [url, item] of Object.entries(inventory || {})) {
      const path = normalize(url);
      if (!sectionOf(path) || !item.title) continue;
      pages[path] = item;
      source[path] = [item.title, ...(index?.[path]?.slice(1) || [])];
    }
    if (!Object.keys(source).length) Object.assign(source, index);

    for (const [path, entry] of Object.entries(source)) {
      if (!sectionOf(path)) continue;
      catalog[path] = entry;
      labels[path] ??= entry[0] + (path.startsWith("/en/") ? " · EN" : "");
    }
    catalogReady = Object.keys(catalog).length > 0;
  } catch {}
  for (const select of [tools, period, comparison])
    attachPicker(select, select === tools);
  document.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    refresh();
  };
  tools.onchange =
    period.onchange =
    comparison.onchange =
    el("from").onchange =
    el("to").onchange =
      refresh;
}
for (const b of document.querySelectorAll("[data-tab]"))
  b.onclick = () => selectTab(b.dataset.tab);
el("retry-health").onclick = refresh;
selectTab(tab, initial.get("path"));
