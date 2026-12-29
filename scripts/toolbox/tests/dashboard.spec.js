const { test, expect } = require("@playwright/test");
test("dashboard filters, dates, missing metrics and mobile layout", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.route("https://gateway-us.umami.is/**", (route) => {
    const u = new URL(route.request().url());
    if (u.searchParams.get("type") === "device")
      return route.fulfill({ status: 503 });
    const json = u.pathname.includes("/share/")
      ? { websiteId: "test", token: "test" }
      : u.pathname.endsWith("stats")
        ? { pageviews: 8, visitors: 3, visits: 4, bounces: 2, totaltime: 10 }
        : u.pathname.endsWith("pageviews")
          ? { pageviews: [] }
          : [];
    return route.fulfill({ json });
  });
  await page.goto("/toolbox-stats/");
  await expect(page.locator("#devices")).toContainText("不可用");
  await expect(page.locator("#totals")).toContainText("50.0%");
  await page.getByText("文章分析", { exact: true }).click();
  await page.click("#tool-trigger");
  await page.fill(".picker input", "pending");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/pod-pending/);
  await page.click("[data-tab=tools]");
  await page.click("#tool-trigger");
  await page.fill(".picker input", "tpys");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/compress/);
  await page.click("#period-trigger");
  await page.getByText("自定义", { exact: true }).last().click();
  await expect(page.locator("#range")).toBeVisible();
  await expect(page.locator("#report")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
});

test("compare aligned days, changed rankings, search outcomes and English drill-down", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.emulateMedia({ colorScheme: "dark" });
  const date = "2024-02-29";
  const requested = [];
  await page.route("https://gateway-us.umami.is/**", (route) => {
    const u = new URL(route.request().url()),
      q = u.searchParams;
    const start = Number(q.get("startAt"));
    const current = start === Date.parse(date + "T00:00:00+08:00");
    const day = current ? date : "2023-02-28";
    let json = [];
    if (u.pathname.includes("/share/"))
      json = { websiteId: "demo", token: "mock" };
    else if (u.pathname.endsWith("/stats")) {
      requested.push({
        start,
        end: Number(q.get("endAt")),
        path: q.get("path"),
      });
      json = {
        pageviews: current ? 40 : 20,
        visitors: 10,
        visits: 15,
        totaltime: 60,
        bounces: 3,
      };
    } else if (u.pathname.endsWith("/pageviews")) {
      json = {
        pageviews: [{ x: day + "T01:00:00Z", y: current ? 3 : 2 }],
        sessions: [],
      };
    } else if (q.get("type") === "path") {
      json = current
        ? [
            { x: "/en/tools/chmod/", y: 7 },
            { x: "/tools/json", y: 8 },
          ]
        : [
            { x: "/tools/compress/", y: 20 },
            { x: "/tools/json/", y: 5 },
          ];
    } else if (q.get("type") === "event") {
      json = [
        { x: "tool-search-open", y: 3 },
        { x: "tool-search-empty", y: 1 },
        { x: "article-end", y: 3 },
        { x: "arbitrary-event", y: 2 },
      ];
    }
    return route.fulfill({ json });
  });
  await page.goto(
    "/toolbox-stats/?period=custom&from=" +
      date +
      "&to=" +
      date +
      "&comparison=year",
  );
  await expect(page.locator("#report")).toBeVisible();
  await expect(page.locator("#totals")).toContainText("同比 +100.0%");
  expect(requested).toContainEqual({
    start: Date.parse("2023-02-28T00:00:00+08:00"),
    end: Date.parse("2023-02-28T23:59:59.999+08:00"),
    path: null,
  });
  await expect(page.locator("#trend .bar")).toHaveCount(24);
  await page.locator("#trend .bar").nth(1).click();
  await expect(page.locator("#point")).toContainText("2023-02-28 01 · 2");
  await expect(page.locator("#decline")).toContainText("20 → 0");
  await expect(page.locator("#growth")).toContainText("5 → 8");
  await expect(page.locator("#outcomes")).toContainText("75.0%");
  await expect(page.locator("#events")).toContainText("到达正文末尾");
  await expect(page.locator("#events")).not.toContainText("arbitrary-event");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await page.locator('#tools a[href*="chmod"]').click();
  await expect(page.locator("#report")).toBeVisible();
  expect(requested.at(-1)).toBeTruthy();
  expect(requested.some((r) => r.path === "/en/tools/chmod/")).toBe(true);
  await expect(page.locator("[data-tab=tools]")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator("#tool-trigger")).toContainText("EN");
  await page.fill("#from", "2024-03-04");
  await expect(page.locator("#status")).toContainText("有效日期");
  await expect(page.locator("#report")).toBeHidden();
});

test("incomplete data never implies zero activity or a drop", async ({
  page,
}) => {
  await page.route("https://gateway-us.umami.is/**", (route) => {
    const u = new URL(route.request().url()),
      q = u.searchParams;
    const json = u.pathname.includes("/share/")
      ? { websiteId: "test", token: "test" }
      : q.get("type") === "path"
        ? Array.from({ length: 500 }, (_, i) => ({
            x: "/posts/p" + i + "/",
            y: 1,
          }))
        : u.pathname.endsWith("/stats")
          ? { pageviews: 0, visitors: 0, visits: 0, totaltime: 0, bounces: 0 }
          : [];
    return route.fulfill({ json });
  });
  await page.goto("/toolbox-stats/?period=7");
  await expect(page.locator("#zero")).toContainText("截断");
  await expect(page.locator("#decline")).toContainText("截断");
  await expect(page.locator("#totals")).not.toContainText(/NaN|Infinity/);
  await expect(page.locator("#outcomes")).toContainText("没有搜索结果记录");
});

test("article review uses published inventory and excludes future articles from zero visits", async ({
  page,
}) => {
  await page.route("https://gateway-us.umami.is/**", (route) => {
    const u = new URL(route.request().url());
    return route.fulfill({
      json: u.pathname.includes("/share/")
        ? { websiteId: "demo", token: "test" }
        : u.pathname.endsWith("/stats")
          ? {
              pageviews: 20,
              visitors: 5,
              visits: 6,
              bounces: 2,
              totaltime: 120,
            }
          : u.searchParams.get("type") === "event"
            ? [{ x: "article-end", y: 4 }]
            : [],
    });
  });
  await page.route("**/toolbox-stats/pages.json", (route) =>
    route.fulfill({
      json: {
        "/posts/new/": {
          title: "新文章",
          published: 1767225600,
          updated: 1767225600,
          description: true,
        },
        "/posts/previous/": {
          title: "历史文章",
          published: 1577836800,
          updated: 1577836800,
          description: false,
        },
      },
    }),
  );
  await page.goto(
    "/toolbox-stats/?tab=posts&period=custom&from=2024-01-01&to=2024-01-05",
  );
  await expect(page.locator("#zero")).toContainText("历史文章");
  await expect(page.locator("#zero")).not.toContainText("新文章");
  await expect(page.locator("#review")).toContainText("缺描述");
  await expect(page.locator("#frequency")).toContainText("20.0");
  await expect(page.locator("#tool option")).toHaveCount(3);
});

test("yearly comparison covers the prior calendar year and flags ambiguous visitors", async ({
  page,
}) => {
  const currentStart = Date.parse("2024-01-01T00:00:00+08:00");
  const periods = [];
  await page.route("https://gateway-us.umami.is/**", (route) => {
    const url = new URL(route.request().url()),
      q = url.searchParams;
    let json = [];
    if (url.pathname.includes("/share/"))
      json = { websiteId: "test", token: "mock" };
    if (url.pathname.endsWith("/pageviews"))
      json = { pageviews: [], sessions: [] };
    if (q.get("type") === "path") {
      const start = Number(q.get("startAt"));
      periods.push([start, Number(q.get("endAt"))]);
      json =
        start === currentStart
          ? [
              { x: "/tools/json/", y: 8 },
              { x: "/tools/json", y: 1 },
            ]
          : [{ x: "/tools/json/", y: 5 }];
    }
    return route.fulfill({ json });
  });
  await page.goto(
    "/toolbox-stats/?tab=tools&period=custom&from=2024-01-01&to=2024-12-31&comparison=year",
  );
  await expect(page.locator("#alias-note")).toBeVisible();
  await expect(page.locator("#tools")).toContainText("≥ 8");
  await expect(page.locator("#growth, #decline").locator("a")).toHaveCount(0);
  expect(periods).toContainEqual([
    Date.parse("2023-01-01T00:00:00+08:00"),
    currentStart - 1,
  ]);
  await expect(page.locator("#trend .bar")).toHaveCount(366);
  await expect(page.locator("#trend .bar").last()).toHaveAttribute(
    "title",
    /2023-12-31/,
  );
});
