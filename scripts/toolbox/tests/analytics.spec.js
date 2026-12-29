const { test, expect } = require("@playwright/test");

test("catalog structured data describes the visible tools", async ({ page }) => {
  await page.goto("./");
  const catalog = await page.locator('script[type="application/ld+json"]').evaluate(el => JSON.parse(el.textContent));
  const cards = await page.locator(".tool-card").evaluateAll(els => els.map(el => el.pathname));
  expect(catalog.mainEntity.numberOfItems).toBe(cards.length);
  expect(catalog.mainEntity.itemListElement.map(item => new URL(item.url).pathname).sort()).toEqual(cards.sort());
  await expect(page.locator('script[src*="umami"]')).toHaveCount(0);
});

test("tool events contain only a fixed tool ID, even with private inputs", async ({ page, baseURL }) => {
  // Serve the production build under its real hostname without contacting the live site.
  const remote = [];
  await page.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.origin === "https://kubeinfo.cn") {
      const response = await route.fetch({ url: new URL(url.pathname, baseURL).href });
      return route.fulfill({ response });
    }
    remote.push(url.href);
    if (url.href !== "https://analytics.umami.is/script.js") return route.abort();
    return route.fulfill({ contentType: "text/javascript", body:
      "window.events = []; window.umami = {track: (...args) => window.events.push(args)};" });
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async () => {} } });
  });
  await page.goto("https://kubeinfo.cn/tools/json/?private=1#hidden");
  const script = page.locator("script[data-website-id]");
  await expect(script).toHaveAttribute("data-exclude-search", "true");
  await expect(script).toHaveAttribute("data-exclude-hash", "true");
  await page.click("#find-tool");
  await page.locator("#choice-menu input").fill("tpys");
  await expect(page.locator("#choice-list [role=option]").first()).toHaveText("图片压缩");
  await page.locator("#choice-menu input").fill("private query");
  await page.locator("#choice-menu input").fill("second query");
  await page.keyboard.press("Escape");
  await page.fill("#utility-input", "bad JSON");
  await page.click("#utility button.primary");
  await expect(page.locator("#utility-status")).toHaveAttribute("data-error", "");
  await page.fill("#utility-input", '{"secret":"private content"}');
  await page.click("#utility button.primary");
  await page.click("#utility-copy");
  await page.click("#utility-save");
  expect(await page.evaluate(() => window.events.filter(([name]) => !name.startsWith("vital-")))).toEqual(
    ["tool-search", "tool-search-empty", "tool-convert", "tool-copy", "tool-download"].map(name => [name, { tool: "json" }])
  );
  expect(remote).toEqual(["https://analytics.umami.is/script.js"]);
  await page.evaluate(() => { window.umami.track = () => { throw new Error("blocked"); }; });
  await page.click("#utility button.primary");
  await expect(page.locator("#utility-status")).toHaveText("处理完成。");
});

test("English catalog records search outcomes once and omits input",async({page})=>{
  await page.goto('/en/tools/');
  await page.evaluate(()=>{
    window.outcomes=[];
    window.trackToolEvent=(...args)=>window.outcomes.push(args);
    document.querySelector('.catalog').addEventListener('click',e=>e.preventDefault());
  });
  const input=page.locator('#english-search');
  await input.fill('private-text-1432');
  await input.press('Enter');
  await input.fill('permission');
  await page.locator('.tool-card:visible').click();
  await input.fill('YAML');
  await input.press('Escape');
  expect(await page.evaluate(()=>window.outcomes)).toEqual(
    ['tool-search','tool-search-empty','tool-search','tool-search-open','tool-search','tool-search-dismiss'].map(name=>[name])
  );
});
