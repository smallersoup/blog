const { test, expect } = require("@playwright/test");

const pageURL =
  "/toolbox-stats/?tab=performance&period=custom&from=2025-03-01&to=2025-03-04";
function sample(date, device, score, overrides = {}) {
  return {
    date,
    at: date + "T06:00:00+08:00",
    path: "/tools/json/",
    device,
    score,
    lcp: 2450,
    fcp: 1140,
    tbt: 35,
    cls: 0.05,
    requests: 12,
    bytes: 180000,
    js: 120000,
    css: 20000,
    images: 3000,
    tips: ["精简首屏未用到的样式"],
    ...overrides,
  };
}
const samples = [
  sample("2025-03-01", "mobile", 96, { bytes: 90000 }),
  sample("2025-03-03", "mobile", 75),
  sample("2025-03-03", "desktop", 97),
  sample("2025-03-03", "mobile", 83, { path: "/tools/", lcp: 3000 }),
  sample("2025-03-05", "mobile", 99),
];
const metrics = [
  { x: "vital-lcp-good", y: 3 },
  { x: "vital-lcp-needs-improvement", y: 1 },
  { x: "vital-inp-poor", y: 1 },
  { x: "tool-search", y: 12 },
  { x: "<b>private</b>", y: 1 },
];
async function mock(page, events = metrics, history = samples) {
  const queries = [];
  await page.route("**/toolbox-stats/performance.json", (r) =>
    history
      ? r.fulfill({ json: { version: 1, samples: history } })
      : r.fulfill({ status: 503 }),
  );
  await page.route("https://gateway-us.umami.is/**", (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.includes("/share/"))
      return route.fulfill({ json: { websiteId: "test", token: "mock" } });
    if (url.searchParams.get("type") === "event") {
      queries.push(url.searchParams);
      return events
        ? route.fulfill({ json: events })
        : route.fulfill({ status: 503 });
    }
    return route.fulfill({ json: [] });
  });
  return queries;
}

test("site performance keeps field ratings and lab samples separate on narrow screens", async ({
  page,
}) => {
  const queries = await mock(page);
  await page.setViewportSize({ width: 320, height: 760 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto(pageURL);
  await expect(page.locator("#vitals")).toContainText("75.0% 良好");
  await expect(page.locator("#vitals")).toContainText("较差 1");
  await expect(page.locator("#vitals")).not.toContainText("private");
  await expect(page.locator("#comparison-trigger")).toBeHidden();
  await expect(page.locator(".lab-item")).toHaveCount(2);
  await expect(page.locator(".lab-item").first()).toContainText("工具箱首页");
  await page.locator(".lab-item").last().click();
  await expect(page.locator(".lab-days button")).toHaveCount(2);
  await expect(page.locator(".lab-days span")).toHaveCount(2);
  await expect(page.locator(".lab-detail")).toContainText("评分下降 21 分");
  await expect(page.locator(".lab-detail")).toContainText("传输量增加");
  await expect(page.locator(".lab-detail")).toContainText("精简首屏");
  await page.locator(".lab-days button").first().focus();
  await expect(page.locator(".lab-history output")).toContainText("96 分");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await page.click("[data-device=desktop]");
  await expect(page.locator(".lab-history output")).toContainText("97 分");
  await expect(page.locator(".lab-detail .alert")).toHaveCount(0);
  expect(queries.length).toBe(1);
  await page.click("#tool-trigger");
  await page.fill(".picker input", "tpys");
  await page.keyboard.press("Enter");
  await expect(page.locator("#lab")).toContainText("未纳入");
  await expect(page.locator("#vitals")).toContainText("75.0%");
  expect(queries.at(-1).get("path")).toBe("/tools/compress/");
  await page.click("[data-tab=all]");
  await expect(page.locator("#performance")).toBeHidden();
  await expect(page.locator("#comparison-trigger")).toBeVisible();
  await expect(page.locator("#report")).toBeVisible();
});

test("no field samples, partial or failed requests cannot appear as 100% good", async ({
  page,
}) => {
  await mock(page, []);
  await page.goto(pageURL);
  await expect(page.locator("#vitals")).toContainText("还没有");
  await mock(page, Array(500).fill({ x: "vital-lcp-good", y: 1 }));
  await page.reload();
  await expect(page.locator("#vitals")).toContainText("截断");
  await mock(page, null);
  await page.reload();
  await expect(page.locator("#vitals")).toContainText("不可用");
  await expect(page.locator(".lab-item")).toHaveCount(2);
  await mock(page, metrics, null);
  await page.reload();
  await expect(page.locator("#lab")).toContainText("不可用");
  await expect(page.locator("#vitals")).toContainText("75.0%");
  await page.click("#period-trigger");
  await page.locator("#period-options").getByText("近 90 天").click();
  await expect(page).toHaveURL(/period=90/);
});

test("historical bars and same-day selections update the entire lab report", async ({
  page,
}) => {
  const revision = "1234567890abcdef".repeat(2) + "12345678";
  const earlier = sample("2025-03-01", "mobile", 90, {
    at: "2025-03-01T13:00:00+08:00",
    lcp: 1260,
    cls: 0.0014,
    tbt: 18,
    requests: 15,
    bytes: 94000,
    tips: ["按显示尺寸提供压缩图片"],
    revision,
    retried: true,
  });
  await mock(page, metrics, [
    earlier,
    sample("2025-03-03", "mobile", 75, { revision: "../not-a-commit" }),
    samples[0],
    samples[2],
  ]);
  await page.setViewportSize({ width: 320, height: 760 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto(pageURL);
  const days = page.locator(".lab-days button");
  const detail = page.locator(".lab-detail");
  const picker = page.getByRole("combobox", { name: "检测时间" });
  await expect(days).toHaveCount(2);
  await expect(picker.locator("option")).toHaveCount(3);
  await expect(detail).toContainText("评分下降 15 分");
  await expect(detail.locator("a")).toHaveCount(0);
  await days.last().press("ArrowLeft");
  await expect(days.first()).toBeFocused();
  await expect(days.first()).toHaveAttribute("aria-pressed", "true");
  await expect(detail).toContainText("13:00:00 · 90 分");
  await expect(detail).toContainText("评分下降 6 分");
  await expect(detail).toContainText("自动复测通过");
  await expect(detail).toContainText("按显示尺寸");
  await expect(detail).not.toContainText("精简首屏");
  await expect(detail.locator("a")).toHaveAttribute(
    "href",
    "https://github.com/smallersoup/blog/commit/" + revision,
  );
  for (const value of ["1.26 秒", "18 毫秒", "0.0014", "15 次", "91.8 KiB"])
    await expect(detail.locator(".lab-metrics")).toContainText(value);
  await picker.selectOption({ label: "2025-03-01 06:00:00 · 96 分" });
  await picker.focus();
  await page.keyboard.press("Shift+Tab");
  await expect(days.first()).toBeFocused();
  await expect(detail).toContainText("06:00:00 · 96 分");
  await expect(page.locator(".lab-history output")).toContainText("96 分");
  await expect(detail).not.toContainText("上次检测");
  await expect(detail).not.toContainText("自动复测通过");
  await expect(detail.locator("a")).toHaveCount(0);
  await days.last().click();
  await expect(detail).toContainText("评分下降 15 分");
  await expect(picker.locator("option:checked")).toHaveText(
    "2025-03-03 06:00:00 · 75 分",
  );
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});

test("INP and CLS use snapshots independently and never mix them with final ratings", async ({
  page,
}) => {
  const snapshots = [
    { x: "snapshot-inp-good", y: 3 },
    { x: "snapshot-inp-poor", y: 1 },
    { x: "snapshot-cls-needs-improvement", y: 8 },
    { x: "snapshot-lcp-good", y: 12 },
  ];
  await mock(page, [...snapshots, { x: "vital-cls-good", y: 2 }]);
  await page.goto(pageURL);
  const inp = page.locator(".vital").filter({ hasText: "INP" });
  const cls = page.locator(".vital").filter({ hasText: "CLS" });
  await expect(inp).toContainText("页面内快照");
  await expect(inp).toContainText("75.0% 良好");
  await expect(inp).toContainText("4 次");
  await expect(cls).not.toContainText("页面内快照");
  await expect(cls).toContainText("100.0% 良好");
  await expect(cls).toContainText("2 次");
  await expect(page.locator(".vital").filter({ hasText: "LCP" })).toContainText(
    "暂无样本",
  );
  await mock(page, [...snapshots, { x: "vital-inp-poor", y: 1 }]);
  await page.reload();
  await expect(cls).toContainText("页面内快照");
  await expect(cls).toContainText("需改进 8");
  await expect(inp).not.toContainText("页面内快照");
  await expect(inp).toContainText("0.0% 良好");
  await expect(inp).toContainText("1 次");
});
