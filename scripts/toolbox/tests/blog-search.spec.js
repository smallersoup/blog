const { test, expect } = require("@playwright/test");

test.beforeEach(async ({ page, baseURL }) => {
  const origin = new URL(baseURL).origin;
  await page.route("**/*", route =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort()
  );
});

test("first search uses the latest input when the index arrives, with one request", async ({ page }) => {
  const requests = [];
  await page.route("**/index.json", route => { requests.push(route); });
  await page.goto("/");
  await page.locator("#search-button").click();
  const input = page.locator("#search-query");
  await input.pressSequentially("json");
  await expect.poll(() => requests.length).toBeGreaterThan(0);
  // Hold the response until all the keystrokes have already happened.
  await requests[0].continue();
  const result = page.locator('#search-results a[href="/tools/json/"]');
  await expect(result).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(input).not.toBeFocused();
  await page.keyboard.press("/");
  await expect(input).toBeFocused();
  await expect(input).toHaveValue("");
  await expect(page.locator("#search-results a")).toHaveCount(0);
  await input.fill("Pending");
  await expect(page.locator('#search-results a[href="/posts/pod-pending/"]')).toBeVisible();
  expect(requests).toHaveLength(1);
});

test("closing during an index request discards the previous search", async ({ page }) => {
  let pending;
  await page.route("**/index.json", route => { pending = route; });
  await page.goto("/posts/pod-pending/");
  await page.keyboard.press("/");
  await page.locator("#search-query").fill("json");
  await expect.poll(() => !!pending).toBe(true);
  await page.keyboard.press("Escape");
  await pending.continue();
  await page.waitForLoadState("networkidle");
  await expect(page.locator("#search-wrapper")).toBeHidden();
  await page.keyboard.press("/");
  await expect(page.locator("#search-results a")).toHaveCount(0);
});

test("mobile search uses the edited query and clears results when emptied", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  await page.route("**/index.json", async route => {
    await gate;
    await route.continue();
  });
  await page.goto("/");
  await page.locator("#search-button-mobile").click();
  const input = page.locator("#search-query");
  await input.fill("json");
  await input.fill("一直 Pending");
  await expect(page.locator("#search-results")).toContainText("加载");
  release();
  await expect(page.locator('#search-results a[href="/posts/pod-pending/"]')).toBeVisible();
  await expect(page.locator('#search-results a[href="/tools/json/"]')).toHaveCount(0);
  await input.clear();
  await expect(page.locator("#search-results")).toBeEmpty();
});

test("a failed search can retry without reloading the article", async ({ page }) => {
  let attempts = 0;
  await page.route("**/index.json", route =>
    ++attempts === 1 ? route.fulfill({ status: 503 }) : route.continue()
  );
  await page.goto("/posts/pod-pending/");
  await page.keyboard.press("/");
  const input = page.locator("#search-query");
  await expect(page.locator("#search-results")).toContainText("重试");
  await input.press("Enter");
  await expect(page.locator("#search-results")).not.toContainText("重试");
  await input.fill("json");
  await expect(page.locator('#search-results a[href="/tools/json/"]')).toBeVisible();
  expect(attempts).toBe(2);
});

test('body shards wait for a search term',async({page})=>{
  const requests=[];
  page.on('request',r=>{if(new URL(r.url()).pathname.includes('/search/'))requests.push(r.url())});
  await page.goto('/');
  await page.click('#search-button');
  await page.waitForTimeout(600);
  expect(requests).toHaveLength(0);
  await page.fill('#search-query','ifcfg-eno16777736');
  await expect(page.locator('#search-results')).toContainText('NAT');
  expect(requests.length).toBe(6);
});

test("blog search records only one outcome per completed dialog and no terms", async ({page})=>{
  await page.goto("/");
  await page.evaluate(()=>{
    window.results=[];
    window.umami={track:(...args)=>window.results.push(args)};
    document.getElementById("search-results").addEventListener("click",event=>event.preventDefault());
  });
  const input=page.locator("#search-query");
  const match=page.locator('#search-results a[href="/tools/json/"]');
  await page.keyboard.press("/");
  await input.fill("json");
  await expect(match).toBeVisible();
  await match.click();
  await page.keyboard.press("Escape");
  await page.keyboard.press("/");
  await input.fill("ifcfg-eno16777736");
  await expect(page.locator("#search-results")).toContainText("NAT");
  await page.keyboard.press("Escape");
  await page.keyboard.press("/");
  await input.fill("private-text-8f52ed84");
  await expect(page.locator("#search-results")).toContainText("没有匹配");
  await page.keyboard.press("Escape");
  expect(await page.evaluate(()=>window.results)).toEqual([["site-search-open"],["site-search-dismiss"],["site-search-empty"]]);
});

test("the blog loads Fuse only on demand and can retry without refetching the index", async ({ page }) => {
  let engines = 0, indexes = 0;
  await page.route("**/js/fuse.min.*.js", route => {
    engines++;
    return engines === 1 ? route.fulfill({status: 503}) : route.continue();
  });
  await page.route("**/index.json", route => {
    indexes++;
    return route.continue();
  });
  await page.goto("/");
  expect(engines).toBe(0);
  expect(indexes).toBe(0);
  await page.keyboard.press("/");
  const input = page.locator("#search-query");
  await expect(page.locator("#search-results")).toContainText("重试");
  await input.press("Enter");
  await input.fill("Pending");
  await expect(page.locator('#search-results a[href="/posts/pod-pending/"]')).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("/");
  await input.fill("JSON");
  await expect(page.locator('#search-results a[href="/tools/json/"]')).toBeVisible();
  expect(engines).toBe(2);
  expect(indexes).toBe(1);
});
