const { test, expect } = require("@playwright/test");
const url = "/toolbox-stats/?tab=health";
const ago = hours => new Date(Date.now() - hours * 3600000).toISOString();
const run = (counts, status = "success", hours = 1) => ({
  status, counts, at: ago(hours), revision: "a".repeat(40), runId: 12345,
});
function sample(hours, cls) {
  const at = ago(hours);
  return {
    date: at.slice(0, 10), at, path: "/tools/latex/", device: "desktop", score: 95,
    lcp: 2250, cls, tbt: 5, fcp: 1000, requests: 9, bytes: 50000, js: 22000,
    css: 1000, images: 2000, tips: [],
  };
}
const data = {
  seo: run({ html: 340, sitemap: 258, reciprocal: 20 }),
  images: run({ references: 534, urls: 1451, failed: 1, missingDimensions: 0 }, "failure"),
  live: run({ pages: 101, assets: 20, failed: 0 }, "success", 240),
};
async function mock(page, checks, samples) {
  const thirdParty = [];
  await page.route("https://gateway-us.umami.is/**", route => {
    thirdParty.push(route.request().url());
    return route.fulfill({ status: 503 });
  });
  await page.route("**/toolbox-stats/health.json", route =>
    route.fulfill(checks ? { json: { version: 1, checks } } : { status: 503 }));
  await page.route("**/toolbox-stats/performance.json", route =>
    route.fulfill(samples ? { json: { version: 1, samples } } : { status: 503 }));
  return thirdParty;
}

test("health works independently of analytics, orders failures first and links to device history", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.emulateMedia({ colorScheme: "dark" });
  const requests = await mock(page, data, [
    sample(1, 0.4), sample(2, 0.2), sample(4, 0),
    { ...sample(1, 0.9), path: "https://invalid.test/" },
  ]);
  await page.goto(url);
  await expect(page.locator("#checks .row").first()).toContainText("文章图片");
  await expect(page.locator("#checks .row").first().locator("a")).toHaveAttribute("href", /runs\/12345$/);
  await expect(page.locator("#checks")).toContainText("已过期");
  await expect(page.locator("#checks")).toContainText("待检查");
  await expect(page.locator("#checks [data-state=passed]")).toHaveCount(1);
  await expect(page.locator("#warnings")).toContainText("CLS 0.2 → 0.4");
  await expect(page.locator("#warnings a")).toHaveCount(1);
  await expect(page.locator("form")).toBeHidden();
  expect(requests).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.locator("#warnings a").click();
  await expect(page.locator(".lab-detail")).toContainText("0.4");
  await expect(page.locator("[data-device=desktop]")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#tool")).toHaveValue("/tools/latex/");
  await page.locator("[data-device=mobile]").click();
  await expect(page).toHaveURL(/device=mobile/);
  await page.locator("[data-tab=health]").click();
  await expect(page.locator("#health")).toBeVisible();
  await page.locator("[data-tab=tools]").click();
  await expect(page.locator("form")).toBeVisible();
  await expect(page.locator("#health")).toBeHidden();
});

test("one sample, duplicates and stale data never establish consecutive failures", async ({ page }) => {
  const one = sample(1, 0.3);
  await mock(page, null, [one, one, ...[96, 120].map(h => ({ ...sample(h, 0.8), device: "mobile" }))]);
  await page.goto(url + "&period=custom&from=no");
  await expect(page.locator("#checks")).toContainText("不可用");
  await expect(page.locator("#warnings")).toContainText("暂无可比结果");
  await expect(page.locator("#warnings")).toContainText("1 组超过两天");
  await expect(page.locator("#warnings a")).toHaveCount(0);
  await mock(page, { images: run({}), seo: { ...data.seo, runId: "invalid" } }, null);
  await page.click("#retry-health");
  await expect(page.locator("#warnings")).toContainText("不可用");
  await expect(page.locator("#checks")).toContainText("缺少明细");
  await expect(page.locator("#checks [data-state=passed]")).toHaveCount(0);
  await expect(page.locator("#checks a[href*=invalid]")).toHaveCount(0);
});

test("link audit separates missing URLs and sharing refusals without exposing raw report fields", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.emulateMedia({ colorScheme: "dark" });
  const counts = { urls: 3623, failed: 120, missing: 14, sharing: 80, forbidden: 5, timeouts: 1 };
  await mock(page, { links: { ...run(counts, "failure"), raw: "private.example" } }, []);
  await page.goto(url);
  const links = page.locator("#checks .row").filter({ hasText: "文章链接" });
  await expect(links).toContainText("404/410 共 14 处");
  await expect(links).toContainText("分享按钮 403 共 80 处");
  await expect(links).toContainText("其他异常 20 处");
  await expect(links).not.toContainText("private.example");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await mock(page, { links: run({ ...counts, failed: 0 }) }, []);
  await page.click("#retry-health");
  await expect(links).toContainText("缺少明细");
  await expect(links).not.toContainText("未发现异常");
});

test("related cover failures are visible independently of body images", async ({ page }) => {
  const images = { ...data.images.counts, failed: 0, coverReferences: 430, coverUrls: 225, coverErrors: 2 };
  await mock(page, { images: run(images) }, []);
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(url);
  const row = page.locator("#checks .row").filter({ hasText: "文章图片" });
  await expect(row.locator(".state")).toHaveAttribute("data-state", "failed");
  await expect(row).toContainText("正文 534 处引用 · 1451 个地址 · 失败 0");
  await expect(row).toContainText("相关文章封面 430 处 · 225 个地址 · 异常 2");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  delete images.coverErrors;
  await page.click("#retry-health");
  await expect(row).toContainText("缺少明细");
});
