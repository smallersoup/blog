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
