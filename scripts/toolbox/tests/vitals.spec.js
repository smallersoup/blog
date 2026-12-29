const { test, expect } = require("@playwright/test");
test.use({ serviceWorkers: "block" });

test("Web Vitals stay off on local copies and tracking-free pages", async ({
  page,
  request,
}) => {
  await page.route("**/*", (route) =>
    new URL(route.request().url()).hostname === "127.0.0.1"
      ? route.continue()
      : route.abort(),
  );
  await page.goto("json/");
  await expect(page.locator('script[src*="/js/vitals."]')).toHaveCount(0);
  for (const url of ["/privacy/", "/en/privacy/", "/contact/", "/about/"]) {
    expect(await (await request.get(url)).text()).not.toContain("/js/vitals.");
  }
  for (const url of ["/tools/", "/en/tools/", "/posts/pod-pending/"]) {
    expect(await (await request.get(url)).text()).toMatch(
      /\/js\/vitals\.[a-f0-9]{64}\.js/,
    );
  }
});

test("Web Vitals queue for Umami, exclude private data and count each metric once", async ({
  page,
  baseURL,
}) => {
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === "https://kubeinfo.cn") {
      const response = await route.fetch({
        url: new URL(url.pathname, baseURL).href,
        maxRedirects: 0,
      });
      return route.fulfill({ response });
    }
    if (url.href !== "https://analytics.umami.is/script.js")
      return route.abort();
    await gate;
    return route.fulfill({
      contentType: "text/javascript",
      body: "window.events = []; window.umami = {track: (...args) => window.events.push(args)};",
    });
  });

  // Supply stable inputs across engines while running the real web-vitals library.
  await page.addInitScript(() => {
    Object.defineProperty(performance, "getEntriesByType", {
      value: (type) => (type === "navigation" ? [{ responseStart: 1 }] : []),
    });
    window.PerformanceEventTiming = class {};
    window.PerformanceEventTiming.prototype.interactionId = 0;
    const entries = {
      paint: { name: "first-contentful-paint", startTime: 1900 },
      "largest-contentful-paint": { startTime: 4200 },
      "layout-shift": { value: 0.2, startTime: 100 },
      event: { interactionId: 7, duration: 550 },
    };
    window.PerformanceObserver = class {
      static supportedEntryTypes = Object.keys(entries);
      constructor(callback) {
        this.callback = callback;
      }
      observe({ type }) {
        if (!entries[type]) return;
        this.type = type;
        if (type === "layout-shift") window.observingCLS = true;
        if (type === "paint" || type === "largest-contentful-paint") {
          this.callback({ getEntries: () => [entries[type]] });
        }
      }
      disconnect() {
        if (this.type === "largest-contentful-paint") window.finishedLCP = true;
      }
      takeRecords() {
        return [entries[this.type]];
      }
    };
    window.hide = () => {
      Object.defineProperty(document, "visibilityState", {
        value: "hidden",
        configurable: true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
      // A second hide with a different CLS score must not add a second event.
      entries["layout-shift"] = { value: 0.5, startTime: 600 };
    };
  });

  try {
    await page.goto("https://kubeinfo.cn/tools/json/?key=private#secret", {
      waitUntil: "domcontentloaded",
    });
    await page.waitForFunction(() => window.observingCLS);
    await page.keyboard.press("a");
    await page.waitForFunction(() => window.finishedLCP);
    expect(await page.evaluate(() => !!window.umami)).toBe(false);
  } finally {
    release();
  }
  await page.waitForLoadState("load");
  await page.evaluate(() => {
    window.hide();
    window.hide();
  });
  await expect
    .poll(() => page.evaluate(() => window.events.slice().sort()))
    .toEqual([
      ["vital-cls-needs-improvement"],
      ["vital-fcp-needs-improvement"],
      ["vital-inp-poor"],
      ["vital-lcp-poor"],
      ["vital-ttfb-good"],
    ]);
});
