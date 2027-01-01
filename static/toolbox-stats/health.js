// The dashboard is public. Use only known counters, pages and GitHub run IDs.
const actions = "https://github.com/smallersoup/blog/actions/";
const day = 86400000;
const count = n => Number.isSafeInteger(n) && n >= 0;
const coverFields = ["coverReferences", "coverUrls", "coverErrors"];
function validCovers(c) {
  return !coverFields.some(k => k in c) ||
    (coverFields.every(k => count(c[k])) && c.coverErrors <= c.coverReferences);
}
const stamp = ms => new Date(ms + 8 * 3600000).toISOString().slice(0, 16).replace("T", " ");
const checks = [
  ["seo", "SEO 与内链", "deploy", ["sitemap", "html", "reciprocal"],
    c => c.html + " 个页面 · 站点地图 " + c.sitemap + " 项 · " + c.reciprocal + " 对互链"],
  ["images", "文章图片", "article-images", ["references", "urls", "failed", "missingDimensions"],
    c => "正文 " + c.references + " 处引用 · " + c.urls + " 个地址 · 失败 " + c.failed + " · 缺宽高 " + c.missingDimensions +
      (count(c.coverReferences) ? " · 相关文章封面 " + c.coverReferences + " 处 · " + c.coverUrls + " 个地址 · 异常 " + c.coverErrors : "")],
  ["live", "线上验收", "site-audit", ["pages", "assets", "failed"],
    c => c.pages + " 个页面 · " + c.assets + " 项资源 · 失败 " + c.failed],
  ["links", "文章链接", "site-audit", ["urls", "failed", "missing", "sharing", "forbidden", "timeouts"],
    c => {
      const other = c.failed - c.missing - c.sharing - c.forbidden - c.timeouts;
      if (!c.failed) return c.urls + " 个不同地址 · 未发现异常";
      return c.urls + " 个不同地址 · " + c.failed + " 处异常（含重复引用）" +
        " · 404/410 共 " + c.missing + " 处 · Reddit 分享按钮 403 共 " + c.sharing +
        " 处 · 其他 403 共 " + c.forbidden + " 处 · 超时 " + c.timeouts + " 处 · 其他异常 " + other + " 处";
    }],
];

function tag(name, text, style = "") {
  const el = document.createElement(name);
  el.textContent = text;
  el.className = style;
  return el;
}

function row(status, state, title, description, url, label, time) {
  const line = tag("div", "", "row");
  const badge = tag("b", status, "state");
  badge.dataset.state = state;
  const info = tag("span", "");
  info.append(tag("b", title));
  if (description) info.append(tag("small", description));
  if (time) info.append(tag("small", time));
  const link = tag("a", label);
  link.href = url;
  if (url.startsWith(actions)) {
    link.rel = "noreferrer";
    link.target = "_blank";
  }
  link.setAttribute("aria-label", title + " · " + label);
  line.append(badge, info, link);
  return line;
}

function audit(data) {
  if (!data.checks || Array.isArray(data.checks) || typeof data.checks !== "object")
    throw Error("Invalid checks");
  const statuses = { success: "通过", failure: "失败", skipped: "已跳过", cancelled: "已取消" };
  const results = checks.map(([key, title, workflow, fields, describe]) => {
    const r = data.checks[key];
    const ms = Date.parse(r?.at);
    if (!r || !Object.hasOwn(statuses, r.status) || !(ms > 0 && ms <= Date.now() + 300000)
        || !count(r.runId) || !r.runId || !/^[a-f0-9]{40}$/.test(r.revision)) {
      return [1, row(r ? "数据异常" : "待检查", "pending", title, "",
        actions + "workflows/" + workflow + ".yml", "查看任务")];
    }
    const stale = Date.now() - ms > 8 * day;
    const complete = fields.every(k => count(r.counts?.[k])) && (key !== "images" || validCovers(r.counts)) && (key !== "links" ||
      (r.counts.urls > 0 && r.counts.missing + r.counts.sharing + r.counts.forbidden + r.counts.timeouts <= r.counts.failed));
    const failed = r.status === "failure" || (complete && (r.counts.failed || r.counts.missingDimensions || r.counts.coverErrors));
    const state = failed ? "failed" : stale || !complete || r.status !== "success" ? "pending" : "passed";
    const label = failed ? "失败" : stale ? "已过期" : !complete && r.status === "success" ? "缺少明细" : statuses[r.status];
    const summary = complete ? describe(r.counts) : key === "links" ? "详细链接报告见周检附件" : "暂无可用的统计明细";
    return [state === "failed" ? 0 : state === "pending" ? 1 : 2,
      row(label, state, title, summary, actions + "runs/" + r.runId, "查看记录",
        stamp(ms) + " · " + r.revision.slice(0, 9) + (stale ? " · 已过期" : ""))];
  });
  return results.sort(([a], [b]) => a - b).map(([, line]) => line);
}

const pages = new Map([
  ["/", "博客首页"], ["/tools/", "工具箱首页"], ["/tools/json/", "JSON"],
  ["/tools/latex/", "LaTeX"], ["/posts/pod-pending/", "Pod Pending"],
  ["/posts/service-endpoints/", "Service Endpoints"],
]);
const devices = { mobile: "移动端", desktop: "桌面端" };
const metrics = [
  ["score", "评分", n => n < 90, n => n + " 分"],
  ["lcp", "LCP", n => n > 2500, n => n + " 毫秒"],
  ["cls", "CLS", n => n > 0.1, n => n],
  ["tbt", "TBT", n => n > 200, n => n + " 毫秒"],
];

function warnings(data) {
  if (!Array.isArray(data.samples)) throw Error("Invalid history");
  const groups = new Map();
  const now = Date.now();
  for (const sample of data.samples) {
    const ms = Date.parse(sample?.at);
    if (!pages.has(sample?.path) || !Object.hasOwn(devices, sample.device)
        || !(ms > 0 && ms <= now + 300000) || sample.score > 100
        || !metrics.every(([k]) => Number.isFinite(sample[k]) && sample[k] >= 0)) continue;
    const key = sample.device + sample.path;
    if (!groups.has(key)) groups.set(key, new Map());
    groups.get(key).set(ms, sample);
  }
  const issues = [];
  let comparable = 0, stale = 0;
  for (const group of groups.values()) {
    const [last, previous] = [...group.keys()].sort((a, b) => b - a);
    if (now - last > 2 * day) {
      stale++;
      continue;
    }
    if (!previous) continue;
    comparable++;
    const a = group.get(previous), b = group.get(last);
    const failures = metrics.filter(([k, , misses]) => misses(a[k]) && misses(b[k]));
    if (!failures.length) continue;
    const description = failures.map(([k, label, , format]) =>
      label + " " + format(a[k]) + " → " + format(b[k])).join(" · ");
    const query = new URLSearchParams({ tab: "performance", path: b.path, device: b.device, period: 90 });
    issues.push(row("需关注", "pending", pages.get(b.path) + " · " + devices[b.device],
      description, "?" + query, "查看趋势", stamp(previous) + " → " + stamp(last)));
  }
  const missing = pages.size * Object.keys(devices).length - comparable - stale;
  const summary = [comparable + " 组可比较", comparable ? issues.length + " 组连续未达标" : "暂无可比结果"];
  if (stale) summary.push(stale + " 组超过两天未更新");
  if (missing) summary.push(missing + " 组样本不足");
  return [tag("p", summary.join(" · ")), ...issues];
}

export async function showHealth(signal, current) {
  async function load(id, file, render) {
    const target = document.getElementById(id);
    target.textContent = "正在读取记录…";
    try {
      const response = await fetch("./" + file, { cache: "no-store", signal });
      if (!response.ok) throw Error("Request failed");
      const data = await response.json();
      if (data?.version !== 1) throw Error("Invalid version");
      if (current()) target.replaceChildren(...render(data));
    } catch {
      if (current()) target.textContent = "记录暂时不可用，请稍后刷新。";
    }
  }
  await Promise.all([load("checks", "health.json", audit), load("warnings", "performance.json", warnings)]);
}
