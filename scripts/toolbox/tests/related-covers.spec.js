const { test, expect } = require("@playwright/test");

for (const [width, path] of [[360, "/ios/iphone-ipa-signing/"], [1280, "/posts/service-endpoints/"]]) {
  test("related article covers load locally and link to their articles at " + width + "px", async ({ page, baseURL }) => {
    const origin = new URL(baseURL).origin;
    const externalCovers = [];
    await page.route("**/*", route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin === origin) return route.continue();
      if (request.resourceType() === "image" && url.pathname.includes("/covers/")) {
        externalCovers.push(url.href);
      }
      return route.abort();
    });
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto(path);
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);

    const cards = page.locator(".article-link--related").filter({ has: page.locator(".thumbnail_card_related img") });
    const covers = cards.locator(".thumbnail_card_related img");
    expect(await covers.count()).toBeGreaterThan(0);
    for (const cover of await covers.all()) {
      await expect(cover).toHaveAttribute("loading", "lazy");
      await expect(cover).toHaveAttribute("fetchpriority", "low");
      await expect(cover).toHaveAttribute("src", /^\/img\/covers\/.+\.webp$/);
      await expect(cover).toHaveAttribute("width", /^[1-9]\d*$/);
      await expect(cover).toHaveAttribute("height", /^[1-9]\d*$/);
      await expect(cover).toHaveAttribute("srcset", /\d+w\s*,.*\d+w/);
      await expect(cover).toHaveAttribute("sizes", /\S/);
      await cover.scrollIntoViewIfNeeded();
      await expect.poll(() => cover.evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
      const selected = new URL(await cover.evaluate(img => img.currentSrc));
      expect(selected.origin).toBe(origin);
      expect(selected.pathname).toMatch(/^\/img\/covers\/.+\.webp$/);
    }
    expect(externalCovers).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);

    const link = cards.first().locator("header a");
    const href = await link.getAttribute("href");
    expect(href).toMatch(/^\/(?:posts|ios|aigc)\/.+\/$/);
    await link.click();
    await expect(page).toHaveURL(href);
    await expect(page.locator("h1")).toBeVisible();
  });
}
