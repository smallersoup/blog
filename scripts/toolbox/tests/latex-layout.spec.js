const { test, expect } = require("@playwright/test");
test.use({ serviceWorkers: "block" });

test("LaTeX keeps edits and selections made before the tool script arrives", async ({ page }) => {
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  await page.route(/\/latex\.bundle\./, async route => {
    await pending;
    await route.continue();
  });
  try {
    await page.goto("latex/", { waitUntil: "commit" });
    const field = page.locator("#tex-plain");
    await expect(field).toBeEditable();
    const library = await page.evaluate(async () => {
      const { subjects, symbols } = await import("/tools/latex-library.js");
      return { source: subjects[0].items[0][1], labels: symbols[0].items.map(([name]) => name) };
    });
    await expect(field).toHaveValue(library.source);
    await expect(page.locator("#tex-output svg")).toHaveAttribute("aria-label", library.source);
    await expect(page.locator("#tex-insert button")).toHaveText(library.labels);
    await field.fill("2 + x");
    await field.evaluate(node => node.setSelectionRange(4, 5));
  } finally {
    release();
  }
  await expect(page.locator(".cm-content")).toBeFocused();
  await page.keyboard.insertText("y");
  await expect(page.locator("#tex-output svg")).toHaveAttribute("aria-label", "2 + y");
});

test("LaTeX retains the example on script failure and supports retry", async ({ page }) => {
  await page.route(/\/latex\.bundle\./, route => route.abort());
  await page.goto("latex/");
  await expect(page.locator("main > [role=alert]")).toContainText("工具加载失败");
  await expect(page.locator("#tex-output svg")).toBeVisible();
  await expect(page.locator("#tex-plain")).toBeEditable();
  await page.unrouteAll();
  await page.getByRole("link", { name: "重新加载" }).click();
  await expect(page.locator("#tex-svg")).toBeEnabled();
  await expect(page.locator("main > [role=alert]")).toHaveCount(0);
});
