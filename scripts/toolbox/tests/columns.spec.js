const { test, expect } = require("@playwright/test");

const ios = ["/ios/iphone-ipa-signing/", "/ios/stardive/", "/ios/wechat-spotify/"];
const mira = "/aigc/mira-multi-agent-workspace/";

test.beforeEach(async ({ page, baseURL }) => {
  const origin = new URL(baseURL).origin;
  await page.route("**/*", route =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort()
  );
});

test("columns are reachable from the menu and their posts remain in the archive", async ({ page }) => {
  await page.goto("/posts/");
  for (const path of [...ios, mira]) {
    await expect(page.locator(`.simple-entry h2 a[href="${path}"]`)).toHaveCount(1);
  }
  await page.locator('.nested-menu a[aria-label="专栏"]').hover();
  await page.locator('.nested-menu a[href="/aigc/"]').click();
  await page.locator(`.simple-entry h2 a[href="${mira}"]`).click();
  await expect(page.locator("h1")).toContainText("Mira");
  await expect(page.locator('article ol a[href="/aigc/"]').first()).toBeVisible();
});

test("mobile iOS reading order and in-article navigation", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/");
  await page.locator('.mobile-header-row > label[for="mobile-menu-toggle"]').click();
  await page.locator('#mobile-menu-dialog a[href="/ios/"]').click();
  await expect(page).toHaveURL("/ios/");
  const entries = page.locator(".simple-entry h2 a");
  await expect.poll(async () => {
    const paths = await entries.evaluateAll(links => links.map(a => a.pathname));
    return paths.filter(path => ios.includes(path));
  }).toEqual(ios);
  await page.locator(`.simple-entry h2 a[href="${ios[0]}"]`).click();
  for (const [i, path] of ios.entries()) {
    await expect(page).toHaveURL(path);
    await expect(page.locator("h1")).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(360);
    const body = page.locator(".article-content");
    for (const other of ios.filter(url => url !== path)) {
      await expect(body.locator(`a[href="${other}"]`)).toBeVisible();
    }
    if (ios[i + 1]) await body.locator(`a[href="${ios[i + 1]}"]`).click();
  }
});

test("long app names wrap inside the article title with wider fonts", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto("/ios/wechat-spotify/");
  await page.addStyleTag({ content: "#single_header h1 { font-family: monospace; }" });
  const heading = page.locator("#single_header h1");
  await expect(heading).toContainText("PancakeRestore");
  expect(await heading.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test("the original Mira URL still redirects to the AIGC article", async ({ page, request }) => {
  // Serve the target from the local build when the alias sends the browser to production.
  const target = "https://kubeinfo.cn" + mira;
  await page.route(target, async route =>
    route.fulfill({ response: await request.get(mira) })
  );
  await page.goto("/posts/mira-multi-agent-workspace/", { waitUntil: "commit" });
  await expect(page).toHaveURL(target);
  await expect(page.locator("h1")).toContainText("Mira");
});

test("column thumbnails, article covers and social images load locally", async ({ page, request }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  for (const [section, paths] of [["/ios/", ios], ["/aigc/", [mira]]]) {
    await page.goto(section);
    for (const path of paths) {
      const thumb = page.locator(`.column-thumbnail[href="${path}"] img`);
      await thumb.scrollIntoViewIfNeeded();
      await expect.poll(() => thumb.evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
    }
  }
  for (const path of [...ios, mira]) {
    await page.goto(path);
    const cover = page.locator("img.column-cover");
    await expect(cover).toBeVisible();
    await expect.poll(() => cover.evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
    const image = "https://kubeinfo.cn" + (await cover.getAttribute("src"));
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", image);
    await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute("content", image);
    const social = await request.get(new URL(image).pathname);
    expect(social.headers()["content-type"]).toBe("image/jpeg");
  }
});

test("only the leading home cover gets high priority and thumbnails use responsive sources", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const covers = page.locator(".column-thumbnail img");
  const count = await covers.count();
  expect(count).toBeGreaterThan(0);
  const first = await page.locator(".simple-entry").first().locator(".column-thumbnail img").count();
  await expect(page.locator('.column-thumbnail img[fetchpriority="high"][loading="eager"]')).toHaveCount(first);
  await expect(page.locator('.column-thumbnail img[loading="lazy"]')).toHaveCount(count - first);
  await expect(covers.first()).toHaveAttribute("srcset", /240w.*400w.*600w/);
  await expect.poll(() => covers.first().evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
});
