const { test, expect } = require("@playwright/test");

test("ranked search, favorites and recent visits on a dark mobile screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.addInitScript(() => localStorage.setItem("appearance", "dark"));
  await page.goto("./");
  await expect(page.locator("#tools-favorites")).toBeHidden();
  await expect(page.locator("#tools-recent")).toBeHidden();
  await page.click("#find-tool");
  const input = page.locator("#choice-menu input");
  for (const term of ["图片压缩", "tupianyasuo", "tpys", "压图", "compress", "compres", "image compressor"]) {
    await input.fill(term);
    await expect(page.locator("#choice-list [role=option]").first()).toHaveText("图片压缩");
  }
  await input.press("Enter");
  await page.click("#favorite-tool");
  await page.reload();
  await expect(page.locator("#favorite-tool")).toHaveAttribute("aria-pressed", "true");
  await page.goto("excel/");
  await page.goto("./");
  await expect(page.locator("#tools-recent a")).toHaveText(["Excel 与 JSON 互转", "图片压缩"]);
  await page.locator("#tools-favorites a").click();
  await page.click("#favorite-tool");
  await page.goto("./");
  await expect(page.locator("#tools-favorites")).toBeHidden();
  await expect(page.locator("#tools-recent a").first()).toHaveText("图片压缩");
});

test("mobile home search, favorite shortcut and clear recent", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("json/");
  await page.goto("./");
  await page.click('[data-favorite="json"]');
  await expect(page.locator("#tools-favorites a")).toHaveCount(1);
  await page.click("#clear-recent");
  await page.reload();
  await expect(page.locator("#tools-recent")).toBeHidden();
  await expect(page.locator('[data-favorite="json"]')).toHaveAttribute("aria-pressed","true");
  await page.click("#hero-search");
  const search = page.locator("#choice-menu input");
  await search.fill("图片压缩");
  await expect(page.locator("#choice-list mark").first()).toHaveText("图片压缩");
  await search.fill("tpys");
  await search.press("Enter");
  await expect(page).toHaveURL(/\/compress\/$/);
});

test("mobile editor applies or discards edits", async ({ page }) => {
  await page.setViewportSize({width:360,height:740});
  await page.goto("json/");
  await page.click("#expand-input");
  await page.fill("#input-editor textarea", '{"port":8080}');
  await page.click("[data-apply]");
  await page.click("#expand-input");
  await page.fill("#input-editor textarea", "discard");
  await page.click("[data-cancel]");
  await expect(page.locator("#utility-input")).toHaveValue('{"port":8080}');
  await page.click("#utility button.primary");
  await expect(page.locator("#utility-output")).toHaveValue(/8080/);
});
