const { test, expect } = require("@playwright/test");
test.use({ viewport: { width: 360, height: 780 }, colorScheme: "dark" });
test("bilingual tool examples and mobile layout", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const [key, pattern] of Object.entries({
    jwt: /signatureVerified/,
    chmod: /644/,
    "cron-builder": /\* \* \* \* \*/,
    "json-go": /UserId float64/,
    "compose-k8s": /kind: Service/,
    "k8s-check": /Pod\/web/,
    "nginx-format": /\n  listen/,
    promql: /\n  rate/,
    "curl-code": /requests.request/,
    "wechat-md": /<strong/,
    mermaid: /flowchart/,
  })) {
    await page.goto(key + "/");
    await expect(page.locator("link[hreflang=en]")).toHaveCount(1);
    if (await page.isVisible("#sample")) await page.click("#sample");
    await page.click("#bench button.primary");
    await expect(page.locator("#result"), key).toHaveValue(pattern);
    if (key === "mermaid")
      await expect(
        page.frameLocator("#rendered iframe").locator("#chart svg"),
      ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      key,
    ).toBe(360);
  }
  expect(errors).toEqual([]);
  await page.goto("/en/tools/");
  await page.fill("#english-search", "permission");
  await expect(page.locator(".tool-card:visible")).toHaveCount(1);
  await page.locator(".tool-card:visible").click();
  await page.uncheck("#option-1");
  await page.click("#bench button.primary");
  await expect(page.locator("#result")).toHaveValue(/444/);
});
test("JPEG budget, unsupported Compose and private Markdown", async ({
  page,
}) => {
  await page.goto("image-kb/");
  const buffer = await page.screenshot();
  await page.setInputFiles("#option-0", {
    name: "sample.png",
    mimeType: "image/png",
    buffer,
  });
  await page.fill("#option-1", "4");
  await page.click("#bench button.primary");
  await expect(page.locator("#result")).toHaveValue(/bytes/);
  expect(
    Number((await page.inputValue("#result")).split(" · ")[1].split(" ")[0]),
  ).toBeLessThanOrEqual(4000);
  await page.goto("compose-k8s/");
  await page.fill(
    "#source",
    "services:\n  web:\n    image: nginx\n    volumes: []",
  );
  await page.click("#bench button.primary");
  await expect(page.locator("#report")).toContainText("volumes");
  await page.goto("wechat-md/");
  const leaked = [];
  page.on("request", (r) => {
    if (r.url().includes("private-test")) leaked.push(r.url());
  });
  await page.fill(
    "#source",
    '**private-test** ![img](https://example.com/private-test) <img src="/private-test">',
  );
  await page.click("#bench button.primary");
  await expect(page.locator("#rendered strong")).toHaveText("private-test");
  await expect(page.locator("#rendered img")).toHaveCount(0);
  expect(
    await page.evaluate(() => JSON.stringify([localStorage, sessionStorage])),
  ).not.toContain("private-test");
  expect(leaked).toEqual([]);
});
// Browser offline emulation can leave the worker online. Stop the origin itself.
async function offlineOrigin(page, baseURL, path) {
  const http = require("node:http");
  const server = http.createServer((req, res) => {
    const upstream = http.get(new URL(req.url, baseURL), (response) => {
      res.writeHead(response.statusCode, {
        "content-type":
          response.headers["content-type"] || "application/octet-stream",
        "cache-control": "no-cache",
      });
      response.pipe(res);
    });
    upstream.on("error", () => res.destroy());
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origin = "http://127.0.0.1:" + server.address().port;
  const stop = () => {
    server.close();
    server.closeAllConnections();
  };
  page.once("close", stop);
  await page.goto(origin + "/tools/" + path);
  return { origin, stop };
}
async function waitUntilCached(page) {
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await expect
    .poll(
      () =>
        page.evaluate(async () => {
          const urls = [
            location.href,
            ...Array.from(
              document.querySelectorAll("script[src],link[rel=stylesheet]"),
              (el) => el.src || el.href,
            ),
          ];
          const cache = await caches.open("kubeinfo-tools-1");
          const stored = new Set(
            (await cache.keys()).map((request) => request.url),
          );
          return urls.filter((url) => !stored.has(url));
        }),
      {
        timeout: 12000,
        message: "Tool page or its CSS and JS missing from the offline cache",
      },
    )
    .toEqual([]);
}
test("visited tools work offline", async ({ page, baseURL }) => {
  const { origin, stop } = await offlineOrigin(page, baseURL, "");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.goto(origin + "/tools/json-go/");
  await page.click("#sample");
  await waitUntilCached(page);
  stop();
  await page.reload();
  await page.click("#sample");
  await page.click("#bench button.primary");
  await expect(page.locator("#result")).toHaveValue(/type Root/);
});
test("Compose output feeds the Kubernetes checker in memory", async ({
  page,
}) => {
  await page.goto("compose-k8s/");
  await page.click("#sample");
  await page.click("#bench button.primary");
  const popup = page.waitForEvent("popup");
  await page.getByText("传到Kubernetes 校验", { exact: true }).click();
  const target = await popup;
  await expect(target.locator("#source")).toHaveValue(/kind: Service/);
  await target.click("#bench button.primary");
  await expect(target.locator("#result")).toHaveValue(
    /Deployment\/web\n✓ Service\/web/,
  );
});
test("first visit can be reopened offline without caching query strings", async ({
  page,
  baseURL,
}) => {
  const { origin, stop } = await offlineOrigin(page, baseURL, "chmod/");
  await waitUntilCached(page);
  await page.evaluate(async () =>
    (await fetch("/tools/json/?private-test=1")).text(),
  );
  expect(
    await page.evaluate(
      async () => !!(await caches.match("/tools/json/?private-test=1")),
    ),
  ).toBe(false);
  stop();
  await page.reload();
  await page.click("#bench button.primary");
  await expect(page.locator("#result")).toHaveValue(/chmod 644/);
  await page.goto(origin + "/tools/uuid/");
  await expect(page.locator("h1")).toHaveText("此工具尚未缓存");
});

test("offline manager lists visited pages and clears only toolbox assets", async ({
  page,
}) => {
  await page.goto("chmod/");
  await waitUntilCached(page);
  await page.goto("./");
  await waitUntilCached(page);
  await page.evaluate(async () => {
    const cache = await caches.open("other-site-cache");
    await cache.put("/example/", new Response("example"));
  });
  await page.click('[data-favorite="chmod"]');
  await page.click("#offline-note summary");
  await expect(
    page.locator('#cache-links a[href$="/tools/chmod/"]'),
  ).toHaveCount(1);
  await page.click("#cache-refresh");
  await expect(page.locator("#cache-status")).toContainText("MiB");
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.click("#cache-clear");
  await expect(page.locator("#cache-status")).toContainText("MiB");
  page.once("dialog", (dialog) => dialog.accept());
  await page.click("#cache-clear");
  await expect(page.locator("#cache-status")).toContainText("暂无离线缓存");
  expect(
    await page.evaluate(async () => await caches.has("other-site-cache")),
  ).toBe(true);
  expect(
    await page.evaluate(() => localStorage.getItem("toolbox.favorites")),
  ).toContain("chmod");
  expect(
    await page.evaluate(() => localStorage.getItem("toolbox.recent")),
  ).toContain("chmod");
});
