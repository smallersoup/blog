const { test, expect } = require("@playwright/test");

const ios = ["/ios/iphone-ipa-signing/", "/ios/stardive/", "/ios/wechat-spotify/"];
const mira = "/aigc/mira-multi-agent-workspace/";

test.beforeEach(async ({ page, baseURL }) => {
  const origin = new URL(baseURL).origin;
  await page.route("**/*", route =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort()
  );
});

test("home links fit on small screens and tablet navigation stays usable", async ({ page }) => {
  await page.goto("/");
  const home = page.locator(".simple-home");
  for (const width of [320, 390, 720, 860, 1152, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(home.locator('a[href="/tags/ai/"]')).toHaveText("AI 工具实践");
    await expect(home.locator('a[href="/tags/ai/"]')).toBeVisible();
    await expect(home.locator('a[href="/tags/iphone/"]')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const broken = await home.locator("a").evaluateAll(links => links.filter(a =>
      a.getClientRects().length > 1 || a.getBoundingClientRect().right > window.innerWidth
    ).map(a => a.textContent));
    expect(broken, `home links at ${width}px`).toEqual([]);
  }
  await page.setViewportSize({ width: 320, height: 780 });
  const language = page.locator(".mobile-header-row .language-switch");
  await expect(language).toHaveText("English");
  await language.click();
  await expect(page).toHaveURL("/en/");
  await expect(language).toHaveText("中文");
  await language.click();
  await expect(page).toHaveURL("/");
  await page.setViewportSize({ width: 860, height: 900 });
  await page.locator('.mobile-header-row > label[for="mobile-menu-toggle"]').click();
  await expect(page.locator('#mobile-menu-dialog a[href="/posts/"]')).toBeVisible();
});

test("iPhone and AI posts are ordinary archive entries without a column menu", async ({ page }) => {
  await page.goto("/posts/");
  await expect(page.locator('a[href="/ios/"], a[href="/aigc/"], a[href="/posts/#columns"], #columns')).toHaveCount(0);
  await expect(page.locator(".main-menu")).not.toContainText("专栏");
  for (const path of [...ios, mira]) {
    await expect(page.locator(`.simple-entry h2 a[href="${path}"]`)).toHaveCount(1);
  }
  await page.locator(`.simple-entry h2 a[href="${mira}"]`).click();
  await expect(page.locator("h1")).toContainText("Mira");
  await expect(page.locator('article ol a[href="/posts/"]').first()).toBeVisible();
  await expect(page.locator('article ol a[href="/aigc/"]')).toHaveCount(0);
});

test("mobile iOS reading order and in-article navigation", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/");
  await page.locator('.mobile-header-row > label[for="mobile-menu-toggle"]').click();
  await page.locator('#mobile-menu-dialog a[href="/posts/"]').click();
  await expect(page).toHaveURL("/posts/");
  const entries = page.locator(".simple-entry h2 a");
  await expect.poll(async () => {
    const paths = await entries.evaluateAll(links => links.map(a => a.pathname));
    return paths.filter(path => ios.includes(path));
  }).toEqual(ios);
  await page.locator(`.simple-entry h2 a[href="${ios[0]}"]`).click();
  for (const [i, path] of ios.entries()) {
    await expect(page).toHaveURL(path);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator('article ol a[href="/ios/"]')).toHaveCount(0);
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

test("legacy column and Mira URLs reach the current pages", async ({ page, request }) => {
  for (const [from, to] of [
    ["/ios/", "/tags/iphone/"],
    ["/aigc/", "/tags/ai/"],
    ["/posts/mira-multi-agent-workspace/", mira],
  ]) {
    // Serve each production redirect target from the local build.
    const target = "https://kubeinfo.cn" + to;
    await page.route(target, async route => route.fulfill({ response: await request.get(to) }));
    await page.goto(from, { waitUntil: "commit" });
    await expect(page).toHaveURL(target);
    await expect(page.locator("h1")).toBeVisible();
  }
  await expect(page.locator("h1")).toContainText("Mira");
});

test("tag thumbnails, article covers and social images load locally", async ({ page, request }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  for (const [section, paths] of [["/tags/iphone/", ios], ["/tags/ai/", [mira]]]) {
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

test("Mira keeps its published image URL and serves responsive body images locally", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto(mira);
  const images = page.locator(".article-content figure img");
  const lead = images.first();
  await expect(lead).toHaveAttribute("src", "/article-images/120e60331b3886992be5.webp");
  await expect(lead).toHaveAttribute("srcset", /400w.*800w.*1280w/);
  await expect(lead).toHaveAttribute("fetchpriority", "high");
  await expect(images.nth(1)).toHaveAttribute("loading", "lazy");
  await expect.poll(() => lead.evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
  expect(await lead.evaluate(img => new URL(img.currentSrc).origin === location.origin)).toBe(true);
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
