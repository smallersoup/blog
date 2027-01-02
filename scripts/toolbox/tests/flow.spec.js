const { test, expect } = require("@playwright/test");

for (const catalog of ["/tools/", "/en/tools/"]) {
  const en = catalog === "/en/tools/";
  test(catalog + " JSON → YAML → TypeScript → diff keeps the language and data in memory", async ({ page }) => {
    await page.goto(catalog + "json/");
    await page.fill("#utility-input", '{"private":42}');
    for (const [slug, name] of [["yaml", "YAML"], ["json-types", "TypeScript"], ["diff", en ? "Text diff" : "文本对比"]]) {
      await page.click("#utility button.primary");
      const next = page.waitForEvent("popup");
      await page.getByText((en ? "Send to " : "传到") + name, { exact: true }).click();
      page = await next;
      await expect(page).toHaveURL(catalog + slug + "/");
      await expect(page.locator("#utility-input,#compare-left")).toHaveValue(/private/);
      if (slug === "yaml") await expect(page.locator("#option-action-trigger")).toHaveText("JSON → YAML");
      expect(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).not.toContain("private");
    }
    await expect(page.locator("#compare-left")).toHaveValue(/number/);
  });

  test(catalog + " all tools have linked next steps", async ({ page }) => {
    await page.goto(catalog);
    const paths = await page.locator(".tool-card").evaluateAll(links => links.map(a => a.pathname));
    for (const path of paths) {
      const html = await (await page.request.get(path)).text();
      expect(html, path).toMatch(new RegExp('id=.?transfer[\\s\\S]*?<a href=.?' + catalog));
    }
  });
}
