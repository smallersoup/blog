const {test, expect} = require("@playwright/test");
test.use({ serviceWorkers: "block" });

test("LaTeX preview needs no editor download and preserves edits while the module arrives", async ({page}) => {
  await page.setViewportSize({width: 360, height: 800});
  const requests = [];
  let resume;
  const gate = new Promise(resolve => { resume = resolve; });
  await page.route("**/vendor/latex-editor.mjs*", async route => {
    requests.push(route.request().url());
    await gate;
    await route.continue();
  });
  await page.goto("latex/");
  await expect(page.locator("#tex-output svg")).toBeVisible();
  expect(requests).toEqual([]);
  const input = page.locator("#tex-plain");
  await input.fill("x + y");
  await input.evaluate(field => field.setSelectionRange(4, 5));
  await expect.poll(() => requests.length).toBe(1);
  expect(requests[0]).toMatch(/latex-editor\.mjs\?v=[a-f0-9]{12}$/);
  resume();
  await expect(page.locator(".cm-content")).toBeFocused();
  await page.keyboard.insertText("z");
  await expect(page.locator("#tex-output svg")).toHaveAttribute("aria-label", "x + z");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
});

test("LaTeX still supports preview and symbol insertion when CodeMirror cannot load", async ({page}) => {
  await page.route("**/vendor/latex-editor.mjs*", route => route.abort());
  await page.goto("latex/");
  await page.click("#tex-clear");
  await page.keyboard.insertText("x + ");
  await page.locator("#tex-insert").getByText("∞", {exact:true}).click();
  await expect(page.locator("#tex-plain")).toHaveValue(/x \+ .*infty/);
  await expect(page.locator("#tex-output svg")).toHaveAttribute("aria-label", /infty/);
});

test("English catalog skips the tool engine and both languages expose canonical share metadata", async ({page}) => {
  const workbench = [];
  page.on("request", req => {
    if (req.url().includes("workbench.bundle.")) workbench.push(req.url());
  });
  await page.goto("/en/tools/");
  await page.fill("#english-search", "permissions");
  await expect(page.locator(".tool-card:visible")).toHaveCount(1);
  expect(workbench).toEqual([]);
  for (const url of ["/en/tools/chmod/", "/tools/chmod/"]) {
    await page.goto(url);
    const meta = (name) => page.locator('meta[property="og:' + name + '"]');
    await expect(meta("title")).toHaveAttribute("content", await page.title());
    await expect(meta("url")).toHaveAttribute("content", await page.locator("link[rel=canonical]").getAttribute("href"));
    await expect(meta("description")).toHaveAttribute("content", await page.locator('meta[name="description"]').getAttribute("content"));
    const image = new URL(await meta("image").getAttribute("content"));
    expect(image.protocol).toBe("https:");
    expect((await page.request.get(image.pathname)).ok()).toBe(true);
  }
});
