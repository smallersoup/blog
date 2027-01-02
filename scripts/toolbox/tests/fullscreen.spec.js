const { test, expect } = require("@playwright/test");
test.use({ serviceWorkers: "block" });

for (const catalog of ["/tools/", "/en/tools/"]) {
  test(catalog + " offers fullscreen on every tool at 320px", async ({ page }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto(catalog);
    const toggle = page.locator(".fullscreen-toggle");
    await expect(toggle).toHaveCount(0);
    const paths = await page.locator(".tool-card").evaluateAll(links => links.map(a => a.pathname));
    expect(paths.length).toBeGreaterThan(0);
    for (const path of paths) {
      await page.goto(path);
      const alternate = catalog === "/tools/" ? "/en" + path : path.slice(3);
      await expect(page.locator(".topbar .language-switch"), path).toHaveAttribute("href", alternate);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBe(320);
      if (catalog === "/en/tools/") {
        const labels = await page.locator("main :is(button, label, option, [placeholder])").evaluateAll(
          nodes => nodes.map(node => [node.textContent, node.placeholder, node.getAttribute("aria-label")].join(" ")).join("\n")
        );
        expect(labels, path).not.toMatch(/\p{Script=Han}/u);
        await expect(page.locator('main a[href^="/tools/"]'), path).toHaveCount(0);
      }
      await toggle.click();
      await expect(toggle, path).toHaveText(catalog === "/tools/" ? "退出全屏" : "Exit fullscreen");
      await expect(page.locator(".site-header"), path).toBeHidden();
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBe(320);
      await page.keyboard.press("Escape");
      await expect(toggle, path).toHaveAttribute("aria-pressed", "false");
      await expect(page.locator(".site-header"), path).toBeVisible();
    }
  });
}

test("the expanded form uses the viewport and preserves edits, results and page position", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("json/");
  const toggle = page.getByRole("button", { name: "全屏", exact: true });
  const input = page.locator("#utility-input");
  const source = '{"port":8080}';
  await input.fill(source);
  await page.evaluate(() => window.scrollTo(0, 100));
  const before = await input.boundingBox();
  await toggle.click();
  const after = await input.boundingBox();
  expect(after.width).toBeGreaterThan(before.width);
  expect(after.height).toBeGreaterThan(before.height);
  await expect(page.locator(".tool-tabs:visible, .guide:visible")).toHaveCount(0);
  await page.click("#option-action-trigger");
  await page.keyboard.press("Escape");
  await expect(page.locator("#choice-menu")).toBeHidden();
  await expect(page.locator("main")).toHaveClass(/expanded/);
  await input.press("Control+Enter");
  await expect(page.locator("#utility-output")).toHaveValue(/8080/);
  await page.getByRole("button", { name: "退出全屏" }).click();
  await expect(toggle).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBe(100);
  await expect(input).toHaveValue(source);
  await expect(page.locator("#utility-output")).toHaveValue(/8080/);
});

test("Escape closes a mobile draft before leaving the workspace", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("json/");
  await page.click("#tool-fullscreen");
  await page.click("#expand-input");
  await page.fill("#input-editor textarea", "discard");
  await page.keyboard.press("Escape");
  await expect(page.locator("#input-editor")).toBeHidden();
  await expect(page.locator("#utility-input")).toHaveValue("");
  await expect(page.locator("#tool-fullscreen")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(page.locator("#tool-fullscreen")).toHaveAttribute("aria-pressed", "false");
});

test("long headings in the WeChat preview still wrap in fullscreen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("wechat-md/");
  await page.fill("#source", "# " + "这是一篇标题很长的文章".repeat(4));
  await page.click("#bench button.primary");
  const title = page.locator("#rendered h1");
  await expect(title).toBeVisible();
  await page.click("#tool-fullscreen");
  expect(await title.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test("a selected image and its result survive fullscreen", async ({ page }) => {
  await page.goto("resize/");
  await page.setInputFiles("#image-file", {
    name: "sample.png", mimeType: "image/png", buffer: await page.screenshot(),
  });
  await expect(page.locator("#original")).toBeVisible();
  await page.click("#tool-fullscreen");
  await page.click("#process-image");
  await expect(page.locator("#result-image")).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(page.locator("#tool-fullscreen")).toBeInViewport();
  await page.click("#tool-fullscreen");
  await expect(page.locator("#original-meta")).toContainText("sample.png");
  await expect(page.locator("#result-image")).toBeVisible();
  await expect(page.locator("#download")).toHaveAttribute("href", /^blob:/);
});
