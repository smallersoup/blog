(() => {
  const body = document.querySelector("article .article-content");
  const bar = document.getElementById("article-progress");
  const resume = document.getElementById("article-resume");
  if (!body || !bar || !resume) return;

  // Only store a stable page ID, the reading fraction and the last visit time.
  const key = "blog.reading.v1";
  const id = bar.dataset.article;
  const maxAge = 30 * 86400000;
  function read() {
    try {
      const records = JSON.parse(localStorage.getItem(key) || "[]");
      const now = Date.now();
      return records
        .filter(
          (r) =>
            r &&
            /^[0-9a-f]{20}$/.test(r.id) &&
            Number.isFinite(r.fraction) &&
            r.fraction > 0 &&
            r.fraction < 1 &&
            Number.isFinite(r.time) &&
            now >= r.time &&
            now - r.time < maxAge,
        )
        .slice(0, 20);
    } catch {
      return [];
    }
  }

  function save(fraction) {
    try {
      const records = read().filter((r) => r.id !== id);
      if (fraction > 0 && fraction < 1)
        records.unshift({ id, fraction, time: Date.now() });
      if (records.length)
        localStorage.setItem(key, JSON.stringify(records.slice(0, 20)));
      else localStorage.removeItem(key);
    } catch {
      /* Storage can be unavailable in private tabs. */
    }
  }

  const previous = read().find((r) => r.id === id);
  if (previous && !location.hash && window.scrollY < 1) {
    resume.querySelector("span").textContent =
      Math.round(previous.fraction * 100) + "%";
    resume.hidden = false;
  }
  resume.querySelector("[data-dismiss]").onclick = () => {
    resume.hidden = true;
    save(0);
  };
  resume.querySelector("[data-resume]").onclick = () => {
    resume.hidden = true;
    const rect = body.getBoundingClientRect();
    const offset =
      rect.top + previous.fraction * Math.max(0, rect.height - innerHeight);
    body.tabIndex = -1;
    body.focus({ preventScroll: true });
    window.scrollBy({ top: offset, behavior: "instant" });
  };

  let reported = false;
  function reportEnd() {
    if (reported || !bar.dataset.site || location.hostname !== bar.dataset.site)
      return;
    reported = true;
    async function notify() {
      try {
        await window.umami?.track("article-end");
      } catch {
        /* Tracking is optional. */
      }
    }
    if (window.umami?.track) notify();
    else
      document
        .querySelector('script[data-id="umami-script"]')
        ?.addEventListener("load", notify, { once: true });
  }

  // Ignore the header, comments, recommendations and footer when calculating progress.
  let frame, timer, pending;
  function flush() {
    clearTimeout(timer);
    if (pending !== undefined) save(pending);
    pending = undefined;
  }
  function update(scrolled) {
    const rect = body.getBoundingClientRect();
    const distance = rect.height - innerHeight;
    const fraction =
      distance > 0 ? Math.min(1, Math.max(0, -rect.top / distance)) : 0;
    const atEnd = rect.bottom <= innerHeight + 1;
    bar.hidden = distance <= 0;
    bar.style.transform = "scaleX(" + (atEnd ? 1 : fraction) + ")";
    bar.setAttribute("aria-valuenow", atEnd ? 100 : Math.floor(fraction * 100));
    if (!scrolled) return;
    if (scrollY > 1) resume.hidden = true;
    if (atEnd && scrollY > 1) reportEnd();
    if (distance <= 0 || (!atEnd && fraction < 0.03)) return;
    pending = atEnd ? 0 : fraction;
    clearTimeout(timer);
    timer = setTimeout(flush, 350);
  }

  window.addEventListener(
    "scroll",
    () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = null;
        update(true);
      });
    },
    { passive: true },
  );
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) flush();
  });
  window.addEventListener("resize", () => update(false));
  if (window.ResizeObserver)
    new ResizeObserver(() => update(false)).observe(body);
  update(false);
})();
