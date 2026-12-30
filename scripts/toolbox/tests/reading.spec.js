const { test, expect } = require("@playwright/test");
const article = "/posts/pod-pending/";
const key = "blog.reading.v1";

test.beforeEach(async ({ page, baseURL }) => {
  const origin = new URL(baseURL).origin;
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin === origin) return route.continue();
    return route.abort();
  });
});

async function scrollToFraction(page, fraction) {
  await page
    .locator("article .article-content")
    .first()
    .evaluate((el, value) => {
      const rect = el.getBoundingClientRect();
      window.scrollBy({
        top: rect.top + (rect.height - innerHeight) * value,
        behavior: "instant",
      });
    }, fraction);
}

test("reading progress, local resume, clearing and anchors on a narrow screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(article + "?private=sample");
  const bar = page.locator("#article-progress");
  const prompt = page.locator("#article-resume");
  await expect(prompt).toBeHidden();
  await scrollToFraction(page, 0.5);
  await expect(bar).toHaveAttribute("aria-valuenow", /^(49|50)$/);
  await expect
    .poll(() => page.evaluate((key) => localStorage.getItem(key), key))
    .toBeTruthy();
  const data = await page.evaluate((key) => localStorage.getItem(key), key);
  expect(data).not.toContain("sample");
  expect(data).not.toContain(article);
  await page.goto("/");
  await expect(bar).toHaveCount(0);
  await page.goto(article + "#bookmark");
  await expect(prompt).toBeHidden();
  await page.goto("/");
  await page.goto(article);
  await expect(prompt).toBeVisible();
  await expect(prompt.locator("span")).toHaveText("50%");
  const box = await prompt.boundingBox();
  expect(box.x + box.width).toBeLessThan(360);
  expect(box.y + box.height).toBeLessThan(740);
  await prompt.locator("[data-resume]").click();
  await expect(prompt).toBeHidden();
  await expect(bar).toHaveAttribute("aria-valuenow", /^(49|50)$/);
  await page.goto("/");
  await page.goto(article);
  await prompt.locator("[data-dismiss]").click();
  await expect(prompt).toBeHidden();
  expect(
    await page.evaluate((key) => localStorage.getItem(key), key),
  ).toBeNull();
});

test("end of article clears its saved position, before the comments", async ({
  page,
}) => {
  await page.goto(article);
  await scrollToFraction(page, 0.5);
  await expect
    .poll(() => page.evaluate((key) => localStorage.getItem(key), key))
    .toBeTruthy();
  await scrollToFraction(page, 1);
  await expect(page.locator("#article-progress")).toHaveAttribute(
    "aria-valuenow",
    "100",
  );
  await expect
    .poll(() => page.evaluate((key) => localStorage.getItem(key), key))
    .toBeNull();
});

test("a production article reports only the end event once without any payload", async ({
  page,
  baseURL,
}) => {
  await page.route("https://kubeinfo.cn/**", async (route) => {
    const local = new URL(new URL(route.request().url()).pathname, baseURL);
    const response = await route.fetch({ url: local.href });
    return route.fulfill({ response });
  });
  await page.addInitScript(() => {
    window.events = [];
    window.umami = {
      track(...args) {
        window.events.push(args);
      },
    };
  });
  await page.goto("https://kubeinfo.cn" + article);
  const getEvents = () =>
    page.evaluate(() =>
      window.events.filter(([name]) => name === "article-end"),
    );
  expect(await getEvents()).toEqual([]);
  await scrollToFraction(page, 1);
  await expect.poll(getEvents).toEqual([["article-end"]]);
  await scrollToFraction(page, 0.5);
  await expect(page.locator("#article-progress")).toHaveAttribute(
    "aria-valuenow",
    /^(49|50)$/,
  );
  await scrollToFraction(page, 1);
  await expect(page.locator("#article-progress")).toHaveAttribute(
    "aria-valuenow",
    "100",
  );
  expect(await getEvents()).toEqual([["article-end"]]);
});

test("expired local records are ignored and recent records are bounded", async ({
  page,
}) => {
  await page.goto(article);
  await page.evaluate((key) => {
    const records = Array.from({ length: 20 }, (_, index) => ({
      id: String(index).padStart(20, "0"),
      fraction: 0.5,
      time: Date.now(),
    }));
    records.unshift({
      id: document.querySelector("#article-progress").dataset.article,
      fraction: 0.45,
      time: Date.now() - 31 * 86400000,
    });
    localStorage.setItem(key, JSON.stringify(records));
  }, key);
  await page.reload();
  await expect(page.locator("#article-resume")).toBeHidden();
  await scrollToFraction(page, 0.5);
  await expect
    .poll(() =>
      page.evaluate((key) => JSON.parse(localStorage.getItem(key)).length, key),
    )
    .toBe(20);
  const records = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)),
    key,
  );
  expect(records[0].id).toEqual(
    await page.locator("#article-progress").getAttribute("data-article"),
  );
});

test("blocking saved positions still permits progress", async ({ page }) => {
  await page.addInitScript((key) => {
    for (const method of ["getItem", "setItem", "removeItem"]) {
      const base = Storage.prototype[method];
      Storage.prototype[method] = function (...args) {
        if (args[0] === key)
          throw new DOMException("storage blocked", "SecurityError");
        return base.apply(this, args);
      };
    }
  }, key);
  await page.goto(article);
  await expect(page.locator("#article-resume")).toBeHidden();
  await scrollToFraction(page, 0.5);
  await expect(page.locator("#article-progress")).toHaveAttribute(
    "aria-valuenow",
    /^(49|50)$/,
  );
  await scrollToFraction(page, 1);
  await expect(page.locator("#article-progress")).toHaveAttribute(
    "aria-valuenow",
    "100",
  );
});

test("blog theme, zen mode and zoom work without blocking external scripts", async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("appearance")) localStorage.setItem("appearance", "light");
  });
  await page.goto("/");
  const blocking = page.locator("head script[src]:not([async]):not([defer]):not([type=module])");
  await expect(blocking).toHaveCount(0);
  await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
  await expect(page.locator("img.logo").first()).toHaveAttribute("srcset", /1x, .* 2x/);
  await page.locator("#appearance-switcher").click();
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);

  await page.goto("/posts/kubernetes-1-38-in-place-pod-resize/");
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  await expect(blocking).toHaveCount(0);
  const zen = page.locator("#zen-mode-button");
  await zen.click();
  await expect(page.locator("body")).toHaveClass(/zen-mode-enable/);
  await zen.click();
  await expect(page.locator("body")).not.toHaveClass(/zen-mode-enable/);
  await expect(page.locator(".article-content img.medium-zoom-image").first()).toBeAttached();
  await expect(page.locator("#article-progress")).toBeAttached();
});
