const { test, expect } = require("@playwright/test");
test.use({ serviceWorkers: "block" });

for (const [tool, workspace, width, height] of [
  ["json", "#utility", 412, 823],
  ["latex", "#tex-workspace", 1350, 940],
  ["latex", "#tex-workspace", 390, 844],
]) {
  test(
    tool + " reserves its controls and workspace on a slow connection at " + width + "px",
    async ({ page }) => {
      await page.setViewportSize({ width, height });
      let release;
      const hold = new Promise((resolve) => {
        release = resolve;
      });
      await page.route(
        /\/(controls|utility|latex)\.bundle\./,
        async (route) => {
          await hold;
          await route.continue();
        },
      );
      const layout = () =>
        page.evaluate((selector) => {
          const box = (s) => document.querySelector(s).getBoundingClientRect();
          const tex = {};
          if (selector === "#tex-workspace") {
            for (const target of [
              selector, "#tex-templates", "#tex-group", "#tex-insert", "#tex-editor",
              "#tex-stage", "#tex-output svg", "#tex-bottom", ".tool-tabs", ".guide",
            ]) {
              const { x, y, width, height } = box(
                document.querySelector(target + "-trigger") ? target + "-trigger" : target,
              );
              tex[target] = { x, y, width, height };
            }
          }
          return {
            tex,
            nav: box(".topbar nav").x,
            editor: box(selector).y,
            height: box(selector).height,
            guide: box(".guide").y,
          };
        }, workspace);

      let initial;
      try {
        await page.goto(tool + "/", { waitUntil: "commit" });
        await page.locator(".guide").first().waitFor({ state: "visible" });
        await page.waitForFunction(() => document.readyState === "interactive");
        await page.evaluate(
          () =>
            new Promise((resolve) =>
              requestAnimationFrame(() =>
                requestAnimationFrame(() => resolve()),
              ),
            ),
        );
        if (tool === "latex") {
          await expect(page.locator(workspace)).toBeVisible();
          await expect(page.locator("#tex-output svg")).toBeVisible();
          await expect(page.locator("#tex-plain")).toHaveValue(/\\int/);
          await expect(page.locator("#tex-insert button")).toHaveCount(16);
        } else {
          await expect(page.locator(workspace)).toBeHidden();
        }
        initial = await layout();
      } finally {
        release();
      }
      await page.waitForLoadState("domcontentloaded");
      await expect(page.locator(workspace)).toBeVisible();
      await expect(page.locator("#favorite-tool")).toBeVisible();
      await expect(page.locator("main > [role=alert]")).toHaveCount(0);
      const final = await layout();
      expect(Math.abs(initial.nav - final.nav)).toBeLessThan(2);
      expect(Math.abs(initial.editor - final.editor)).toBeLessThan(2);
      expect(initial.height).toBeGreaterThan(final.height * 0.9);
      if (tool === "json")
        expect(Math.abs(initial.guide - final.guide)).toBeLessThan(8);
      if (tool === "latex") {
        await expect(page.locator("link[rel=stylesheet]")).toHaveCount(1);
        expect(final.tex).toEqual(initial.tex);
      }
    },
  );
}

test("a failed tool script releases the reserved space and offers a retry", async ({
  page,
}) => {
  await page.route(/\/utility\.bundle\./, (route) => route.abort());
  await page.goto("json/");
  await expect(page.locator("main > [role=alert]")).toContainText(
    "工具加载失败",
  );
  await expect(page.locator("#utility")).toHaveCSS("display", "none");
  await page.unrouteAll();
  await page.getByRole("link", { name: "重新加载" }).click();
  await expect(page.locator("#utility")).toBeVisible();
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("tool instructions remain accessible without a blank workspace", async ({
    page,
  }) => {
    for (const [path, id] of [
      ["json/", "#utility"],
      ["latex/", "#tex-workspace"],
    ]) {
      await page.goto(path);
      await expect(page.locator(id)).toHaveCSS("display", "none");
      await expect(page.locator("noscript .notice")).toBeVisible();
      await expect(page.locator(".guide").first()).toBeVisible();
    }
  });
});

test("home omits unused files and zoom works on an article", async ({
  page,
  baseURL,
}) => {
  await page.route("**/*", (route) =>
    new URL(route.request().url()).origin === new URL(baseURL).origin
      ? route.continue()
      : route.abort(),
  );
  await page.goto("/");
  await expect(page.locator('script[src*="zoom"]')).toHaveCount(0);
  expect(await page.content()).not.toContain("lxgw-wenkai");
  await page.goto("/posts/pod-pending/");
  await expect(page.locator('script[src*="zoom"]')).toHaveCount(1);
  const image = page.locator("img.medium-zoom-image").first();
  await image.scrollIntoViewIfNeeded();
  await expect
    .poll(() => image.evaluate((el) => el.naturalWidth))
    .toBeGreaterThan(0);
  // medium-zoom ignores Escape until its opening transition has ended.
  await image.evaluate((el) => {
    el.addEventListener(
      "medium-zoom:opened",
      () => {
        el.dataset.opened = "true";
      },
      { once: true },
    );
  });
  await image.click();
  await expect(image).toHaveAttribute("data-opened", "true");
  await expect(page.locator(".medium-zoom-image--opened")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".medium-zoom-image--opened")).toHaveCount(0);
});

test("workbench options are ready before JS and keep early selections in both languages", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const lang of ["", "/en"]) {
    let resume;
    const pending = new Promise((resolve) => {
      resume = resolve;
    });
    const bundle = /\/workbench\.bundle\./;
    await page.route(bundle, async (route) => {
      await pending;
      await route.continue();
    });
    const submit = page.locator("#bench button[type=submit]");
    try {
      await page.goto(lang + "/tools/cron-builder/", { waitUntil: "commit" });
      await expect(page.locator("#fields select")).toHaveCount(5);
      await expect(submit).toBeDisabled();
      await expect(page.locator("#source-label")).toBeHidden();
      await page.selectOption("#option-0", "*/10");
      await page.selectOption("#option-4", "1-5");
    } finally {
      resume();
    }
    await page.waitForLoadState("domcontentloaded");
    await page.unroute(bundle);
    await expect(submit).toBeEnabled();
    await submit.click();
    await expect(page.locator("#result")).toHaveValue(/\*\/10 \* \* \* 1-5/);
  }
});
