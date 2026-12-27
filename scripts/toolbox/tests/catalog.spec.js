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
