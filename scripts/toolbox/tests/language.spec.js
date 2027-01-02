const { test, expect } = require("@playwright/test");

test.use({ serviceWorkers: "block" });
test.beforeEach(async ({ page, baseURL }) => {
  const origin = new URL(baseURL).origin;
  await page.route("**/*", route =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort()
  );
});

for (const width of [320, 1280]) {
  test("the English blog and toolbox stay in the selected language at " + width + "px", async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/en/");
    if (width === 320) await page.locator('label[for="mobile-menu-toggle"]:visible').first().click();
    await page.getByRole("link", { name: "Web Tools", exact: true }).click();
    await expect(page).toHaveURL("/en/tools/");
    await expect(page.locator(".topbar .language-switch")).toHaveText("中文");
    await page.locator(".topbar .language-switch").click();
    await expect(page).toHaveURL("/tools/");
    await expect(page.locator(".topbar .language-switch")).toHaveText("English");
    await page.locator(".topbar .language-switch").click();
    await expect(page).toHaveURL("/en/tools/");
    await page.locator('.topbar a[href="/en/"]').click();
    await expect(page).toHaveURL("/en/");
  });
}

test("English readers can find translations in the archive and search", async ({ page }) => {
  await page.goto("/en/posts/");
  const article = "/en/posts/service-endpoints/";
  await expect(page.locator('.simple-entry h2 a[href="' + article + '"]')).toBeVisible();
  await page.keyboard.press("/");
  await page.locator("#search-query").fill("ready endpoints");
  await page.locator('#search-results a[href="' + article + '"]').click();
  await expect(page).toHaveURL(article);
  await expect(page.locator("h1")).toContainText("Ready Endpoints");
});

test("translated articles and tools link directly to each other in both headers and metadata", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  for (const [zh, en] of [
    ["/posts/pod-pending/", "/en/posts/pod-pending/"],
    ["/posts/利用golang优雅的实现单实例/", "/en/posts/go-sync-once/"],
    ["/tools/json/", "/en/tools/json/"],
    ["/tools/chmod/", "/en/tools/chmod/"],
  ]) {
    await page.goto(zh);
    for (const [lang, path] of [["en", en], ["zh-cn", zh]]) {
      const link = page.locator(".main-menu .language-switch:visible, .topbar .language-switch:visible");
      await expect(link).toHaveAttribute("hreflang", lang);
      const alternate = page.locator('head link[rel="alternate"][hreflang="' + lang + '"]');
      expect(decodeURI(new URL(await alternate.getAttribute("href")).pathname)).toBe(path);
      await link.click();
      await expect(page).toHaveURL(url => decodeURI(url.pathname) === path);
      await expect(page.locator("html")).toHaveAttribute("lang", new RegExp("^" + lang, "i"));
    }
  }
});

test("untranslated pages offer the English archive without claiming a matching translation", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  for (const [path, section] of [["/ios/stardive/", "posts"], ["/tools/feedback/", "tools"]]) {
    await page.goto(path);
    const link = page.locator(".language-switch:visible");
    await expect(link).toHaveText("EN " + section);
    await expect(page.locator('head link[hreflang="en"]')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await link.click();
    await expect(page).toHaveURL("/en/" + section + "/");
  }
});

test("the English catalog mirrors the Chinese categories and filters tools by name", async ({ page }) => {
  async function cards(path) {
    await page.goto(path);
    return page.locator(".tool-card").evaluateAll(links => links.map(link => [
      link.closest(".tool-category").id, link.dataset.key, link.pathname,
    ]));
  }

  const zh = await cards("/tools/");
  const en = await cards("/en/tools/");
  expect(en).toEqual(zh.map(([category, key, url]) => [category, key, "/en" + url]));
  const input = page.locator("#english-search");
  await input.fill("PDF merger");
  await expect(page.locator(".tool-card:visible")).toHaveAttribute("href", "/en/tools/pdf-merge/");
  await expect(page.locator(".tool-category:visible")).toHaveCount(1);
  await expect(page.locator("#catalog-title small")).toHaveText("1");
  await input.press("Escape");
  await expect(page.locator(".tool-card:visible")).toHaveCount(zh.length);
  await input.fill("json");
  await input.press("Enter");
  await expect(page).toHaveURL("/en/tools/json/");
  await page.locator(".related-articles a").first().click();
  await expect(page).toHaveURL(/\/en\/posts\//);
  await expect(page.locator('a[href="/en/tools/json/"]').first()).toBeVisible();
});

test("English tools report local processing errors in the page language", async ({ page }) => {
  await page.goto("/en/tools/fraction/");
  await page.fill("#utility-input", "1/0 + 1/2");
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.locator("#utility-status[data-error]")).toHaveText("The denominator cannot be zero.");

  await page.goto("/en/tools/diff/");
  // Set the large fixture directly so the test measures the worker's limit, not keyboard speed.
  await page.locator("#compare-left").evaluate(field => { field.value = "x\n".repeat(30001); });
  await page.click("#compare-run");
  await expect(page.locator("#compare-status[data-error]")).toContainText("30,000 lines");
});
