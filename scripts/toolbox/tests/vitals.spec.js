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

// Run only the production bundle with a controlled clock and browser entries.
async function observeSnapshots(page, request, supported = true) {
  const html = await (await request.get("json/")).text();
  const [path] = html.match(/\/js\/vitals\.[a-f0-9]{64}\.js/);
  await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
  await page.clock.pauseAt(new Date("2026-01-01T00:01:00Z"));
  await page.evaluate((supported) => {
    window.events = [];
    window.umami = { track: (name) => window.events.push(name) };
    window.PerformanceEventTiming = class {};
    window.PerformanceEventTiming.prototype.interactionId = 0;
    window.requestIdleCallback = (fn) => fn();
    const observers = {};
    window.PerformanceObserver = class {
      static supportedEntryTypes = supported
        ? ["paint", "layout-shift", "event"]
        : ["paint"];
      constructor(handler) { this.handler = handler; }
      observe({ type }) {
        (observers[type] ||= []).push(this.handler);
      }
      disconnect() {}
      takeRecords() { return []; }
    };
    window.entry = (type, entry) => {
      for (const fn of observers[type]) fn({ getEntries: () => [entry] });
    };
    window.visibility = (state) => {
      Object.defineProperty(document, "visibilityState", {
        configurable: true, value: state,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    };
  }, supported);
  await page.addScriptTag({ content: await (await request.get(path)).text() });
  await page.evaluate(() => window.entry("paint", {
    name: "first-contentful-paint", startTime: 100,
  }));
}

test("visible snapshots wait for observations and remain distinct from exit ratings", async ({ page, request }) => {
  await observeSnapshots(page, request);
  const snapshots = () => page.evaluate(() => window.events.filter((n) => n.startsWith("snapshot-")));
  await page.clock.runFor(9999);
  expect(await snapshots()).toEqual([]);
  await page.clock.runFor(1);
  expect(await snapshots()).toEqual(["snapshot-cls-good"]);
  // No initial INP. Use the latest available grade a second after the first interaction.
  await page.evaluate(() => window.entry("event", { interactionId: 7, duration: 90 }));
  await page.clock.runFor(999);
  expect(await snapshots()).toEqual(["snapshot-cls-good"]);
  await page.evaluate(() => window.entry("event", { interactionId: 14, duration: 300 }));
  await page.clock.runFor(1);
  expect(await snapshots()).toEqual(["snapshot-cls-good", "snapshot-inp-needs-improvement"]);
  await page.evaluate(() => {
    window.entry("layout-shift", { startTime: 12000, value: 0.4 });
    window.entry("event", { interactionId: 21, duration: 750 });
  });
  await page.clock.runFor(2000);
  await page.evaluate(() => window.visibility("hidden"));
  expect(await page.evaluate(() => window.events.filter((n) => /^(snapshot-|vital-(inp|cls))/.test(n)).sort()))
    .toEqual(["snapshot-cls-good", "snapshot-inp-needs-improvement", "vital-cls-poor", "vital-inp-poor"]);
});

test("early hide cancels snapshots and restoring starts fresh measurements", async ({ page, request }) => {
  await observeSnapshots(page, request);
  await page.evaluate(() => {
    window.entry("layout-shift", { startTime: 300, value: 0.5 });
    window.entry("event", { interactionId: 7, duration: 650 });
  });
  await page.clock.runFor(2000);
  await page.evaluate(() => window.visibility("hidden"));
  await page.clock.runFor(11000);
  const snapshots = () => page.evaluate(() => window.events.filter((n) => n.startsWith("snapshot-")));
  expect(await snapshots()).toEqual([]);
  await page.evaluate(() => {
    window.visibility("visible");
    window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
  });
  await page.clock.runFor(10100);
  expect(await snapshots()).toEqual(["snapshot-cls-good"]);
});

test("unsupported CLS and INP generate no snapshot", async ({ page, request }) => {
  await observeSnapshots(page, request, false);
  await page.clock.runFor(12000);
  expect(await page.evaluate(() => window.events)).toEqual(["vital-fcp-good"]);
});
