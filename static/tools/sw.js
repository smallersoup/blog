// Restrict storage to public toolbox documents and code. Never cache input or analytics.
const prefix = "kubeinfo-tools-";
const version = prefix + "1";
function eligible(address) {
  const url = new URL(address, location.origin);
  if (url.origin !== location.origin || url.hash) return false;
  if (url.search && !/^\?v=[a-f0-9]{12}$/.test(url.search)) return false;
  return (
    (/^\/tools\/(?:[a-z0-9-]+\/)?$/.test(url.pathname) && !url.search) ||
    /^\/tools\/[\w./-]+\.(?:m?js|css|wasm|webmanifest)$/.test(url.pathname)
  );
}
async function store(cache, request, response) {
  if (
    !response.ok ||
    response.redirected ||
    response.status !== 200 ||
    /no-store|private/i.test(response.headers.get("Cache-Control") || "")
  )
    return;
  await cache.put(request, response);
  const keys = await cache.keys();
  for (const old of keys.slice(0, -220)) await cache.delete(old);
}
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith(prefix) && key !== version) await caches.delete(key);
      }
      await clients.claim();
    })(),
  ),
);
self.addEventListener("message", (event) => {
  if (
    !event.source?.url.startsWith(location.origin + "/tools/") ||
    !Array.isArray(event.data)
  )
    return;
  event.waitUntil(
    (async () => {
      const cache = await caches.open(version);
      const urls = new Set(
        event.data
          .filter(eligible)
          .map((url) => new URL(url, location.origin).href),
      );
      const queue = [...urls].slice(0, 30);
      async function warmup(url) {
        try {
          if (!(await cache.match(url)))
            await store(cache, url, await fetch(url, { cache: "force-cache" }));
        } catch {
          /* optional first-load warmup */
        }
      }
      // A slow document must not block caching the stylesheet and editor.
      await Promise.all(
        Array.from({ length: Math.min(4, queue.length) }, async () => {
          while (queue.length) await warmup(queue.shift());
        }),
      );
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (
    request.method !== "GET" ||
    !eligible(request.url) ||
    request.headers.has("range")
  )
    return;
  const network = fetch(request);
  const saved = network.then((response) => {
    const copy = response.clone();
    return caches.open(version).then((cache) => store(cache, request, copy));
  });
  event.waitUntil(saved.catch(() => {}));
  event.respondWith(
    network.catch(async () => {
      const hit = await (await caches.open(version)).match(request);
      if (hit) return hit;
      if (request.mode !== "navigate") return Response.error();
      return new Response(
        '<meta charset="utf-8"><meta name="viewport" content="width=device-width"><h1>此工具尚未缓存</h1><p>请联网后重新打开，或<a href="/tools/">返回工具箱</a>。</p>',
        { status: 503, headers: { "Content-Type": "text/html;charset=utf-8" } },
      );
    }),
  );
});
