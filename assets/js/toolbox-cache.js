// Inlined on the catalog only. Inspect cache bodies only on explicit request.
(() => {
  const section = document.getElementById("offline-note");
  const status = document.getElementById("cache-status");
  const links = document.getElementById("cache-links");
  const refresh = document.getElementById("cache-refresh");
  const clear = document.getElementById("cache-clear");
  const cacheName = "kubeinfo-tools-1";
  let revision = 0;
  async function inspect(measure) {
    const run = ++revision;
    links.replaceChildren();
    clear.hidden = true;
    status.textContent = "正在读取离线缓存…";
    try {
      if (!(await caches.has(cacheName))) {
        if (run === revision)
          status.textContent = "暂无离线缓存。联网访问工具后可再次查看。";
        return;
      }
      const cache = await caches.open(cacheName);
      const files = await cache.keys();
      if (run !== revision) return;
      const urls = new Set(files.map((r) => r.url));
      for (const card of document.querySelectorAll(".tool-card")) {
        if (!urls.has(card.href)) continue;
        const link = document.createElement("a");
        link.href = card.href;
        link.textContent = card.querySelector("h4").textContent;
        links.append(link);
      }
      clear.hidden = !files.length;
      const count =
        "已缓存 " +
        links.childElementCount +
        " 个工具页，共 " +
        files.length +
        " 个文件";
      status.textContent = count + (measure ? "，正在计算大小…" : "。");
      if (!measure) return;
      let bytes = 0;
      for (const request of files) {
        if (run !== revision) return;
        const response = await cache.match(request);
        if (response) bytes += (await response.blob()).size;
      }
      if (run === revision)
        status.textContent =
          count + "，响应内容约 " + (bytes / 1048576).toFixed(2) + " MiB。";
    } catch {
      if (run === revision)
        status.textContent = "无法读取缓存，请检查浏览器存储权限。";
    }
  }
  section.ontoggle = () => {
    if (section.open) inspect(false);
    else revision++;
  };
  refresh.onclick = () => inspect(true);
  clear.onclick = async () => {
    if (
      !confirm(
        "清除本机工具箱的离线页面和组件？下次打开需联网。收藏与最近使用记录会保留。",
      )
    )
      return;
    revision++;
    try {
      await caches.delete(cacheName);
      await inspect(false);
    } catch {
      status.textContent = "未能清除缓存，请检查浏览器存储权限。";
    }
  };
})();
