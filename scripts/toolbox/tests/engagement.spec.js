const { test, expect } = require("@playwright/test");

const report = "/toolbox-stats/?period=custom&from=2025-03-01&to=2025-03-01";
const start = Date.parse("2025-03-01T00:00:00+08:00");
const row = (page, label) =>
  page.locator("#frequency .row").filter({ hasText: label });

async function mock(page, current, previous) {
  const queries = [];
  await page.route("https://gateway-us.umami.is/**", async (route) => {
    const url = new URL(route.request().url());
    const q = url.searchParams;
    const period = Number(q.get("startAt")) === start ? current : previous;
    let json = [];
    if (url.pathname.includes("/share/"))
      json = { websiteId: "test", token: "mock" };
    else if (url.pathname.endsWith("/stats"))
      json = { pageviews: period.views, visitors: 5 };
    else if (q.get("type") === "path") json = period.paths || [];
    else if (q.get("type") === "event") {
      queries.push(q);
      if (!period.events) return route.fulfill({ status: 503 });
      json = await period.events;
    }
    return route.fulfill({ json });
  });
  return queries;
}

test("article frequency compares matching periods using PV despite URL aliases", async ({
  page,
}) => {
  const queries = await mock(
    page,
    {
      views: 40,
      paths: [
        { x: "/posts/article/", y: 6 },
        { x: "/posts/article", y: 2 },
      ],
      events: [
        { x: "article-end", y: 12 },
        { x: "tool-copy", y: 5 },
        { x: "site-search-open", y: 2 },
        { x: "site-search-empty", y: 1 },
        { x: "site-search-dismiss", y: 1 },
      ],
    },
    {
      views: 20,
      events: [
        { x: "article-end", y: 4 },
        { x: "site-search-open", y: 1 },
        { x: "site-search-empty", y: 1 },
      ],
    },
  );
  await page.route("**/toolbox-stats/pages.json", (route) =>
    route.fulfill({ json: { "/posts/article/": { title: "文章" } } }),
  );
  await page.goto(report + "&tab=posts&comparison=year");
  const article = row(page, "到达正文末尾");
  await expect(article.locator("b")).toContainText("30.0");
  await expect(article).toContainText("去年同期 20.0");
  await expect(article).toContainText("同比 +50.0%");
  await expect(page.locator("#frequency .row")).toHaveCount(1);
  await expect(page.locator("#alias-note")).toBeVisible();
  await expect(page.locator("#outcomes")).toContainText("同比 -25.0 个百分点");
  const scope = "re.^/(en/)?(posts|ios|aigc)/";
  expect(queries.map((q) => q.get("path"))).toEqual([scope, scope]);
  expect(queries.map((q) => Number(q.get("startAt"))).sort()).toEqual([
    Date.parse("2024-03-01T00:00:00+08:00"),
    start,
  ]);
});

test("tool actions count repeats, new actions and prior-only events for one page", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  const queries = await mock(
    page,
    {
      views: 10,
      events: [
        { x: "tool-convert", y: 12 },
        { x: "tool-copy", y: 4 },
        { x: "tool-download", y: 1 },
        { x: "tool-search-empty", y: 3 },
        { x: "article-end", y: 1 },
      ],
    },
    {
      views: 5,
      events: [
        { x: "tool-convert", y: 3 },
        { x: "tool-copy", y: 4 },
        { x: "tool-favorite", y: 1 },
        { x: "tool-search-open", y: 2 },
      ],
    },
  );
  await page.goto(report + "&tab=tools&path=/tools/json/");
  await expect(row(page, "转换成功")).toContainText("120.0");
  await expect(row(page, "转换成功")).toContainText("环比 +100.0%");
  await expect(row(page, "复制")).toContainText("环比 -50.0%");
  await expect(row(page, "发起下载")).toContainText("环比 新增");
  await expect(row(page, "新增收藏")).toContainText("环比 -100.0%");
  await expect(page.locator("#frequency .row")).toHaveCount(4);
  await expect(page.locator("#outcomes")).toContainText("环比 +100.0 个百分点");
  expect(queries.map((q) => q.get("path"))).toEqual(["/tools/json/", "/tools/json/"]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("missing data, truncated event metrics and zero PV never imply a trend", async ({
  page,
}) => {
  const partial = Array.from({ length: 500 }, (_, i) => ({
    x: i ? "other-" + i : "article-end",
    y: 3,
  }));
  const current = { views: 10, events: [{ x: "article-end", y: 1 }] };
  const prior = { views: 5, events: partial };
  await mock(page, current, prior);
  await page.goto(report + "&tab=posts");
  const article = row(page, "到达正文末尾");
  await expect(article).toContainText("环比 不可用");
  await expect(article.locator("b")).toContainText("10.0");
  prior.events = null;
  await page.reload();
  await expect(article).toContainText("上期 不可用");
  prior.events = [];
  prior.views = 0;
  await page.reload();
  await expect(article).toContainText("环比 不可用");
  current.events = partial;
  await page.reload();
  await expect(page.locator("#frequency")).toContainText("不完整");
  await expect(page.locator("#outcomes")).toContainText("不完整");
  await expect(page.locator("#events")).toContainText("不可用");
});

test("late comparison from an earlier period cannot replace the active report", async ({
  page,
}) => {
  let release;
  const prior = { views: 10, events: new Promise((done) => (release = done)) };
  const queries = await mock(
    page,
    { views: 10, events: [{ x: "article-end", y: 2 }] },
    prior,
  );
  await page.goto(report + "&tab=posts");
  await expect.poll(() => queries.length).toBe(2);
  prior.events = [{ x: "article-end", y: 1 }];
  await page.click("#comparison-trigger");
  await page.locator("#comparison-options").getByText("同比").click();
  await expect(page.locator("#frequency")).toContainText("同比 +100.0%");
  release([{ x: "article-end", y: 5 }]);
  await expect(page.locator("#frequency")).toContainText("去年同期 10.0");
});

test("custom article URLs stay in the article rankings and drill down by exact path", async ({ page }) => {
  const paths = [{ x: "/ios/iphone-ipa-signing/", y: 5 }, { x: "/aigc/mira-multi-agent-workspace/", y: 2 }];
  const period = { views: 8, events: [], paths };
  const queries = await mock(page, period, period);
  await page.goto(report + "&tab=posts");
  await expect(page.locator("#posts a")).toHaveCount(2);
  await page.locator("#posts a").first().click();
  await expect(page.locator("#tool")).toHaveValue(paths[0].x);
  await expect(page.locator("#report")).toBeVisible();
  expect(queries.at(-1).get("path")).toBe(paths[0].x);
});
