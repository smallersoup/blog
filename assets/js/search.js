// Site override of Blowfish v3.6.0 assets/js/search.js (MIT, see themes/blowfish/LICENSE).
// Copyright (c) 2022 Nuno Coração (https://nunocoracao.com)
(function () {
  const wrapper = document.getElementById("search-wrapper");
  if (!wrapper) return;

  const modal = document.getElementById("search-modal");
  const input = document.getElementById("search-query");
  const output = document.getElementById("search-results");
  const isChinese = document.documentElement.lang.startsWith("zh");
  const shortcutHint = document.getElementById("search-shortcut-hint");
  if (shortcutHint && !/Mac|iPhone|iPad/.test(navigator.platform)) {
    shortcutHint.textContent = "Ctrl K";
  }

  let fuse, entries, options, bodyTimer;
  let full = false, fetching = false;
  async function loadBodies() {
    if (full || fetching || !visible || !input.value.trim()) return;
    fetching = true;
    try {
      const parts = await Promise.all((entries[0]?.shards || []).map(async url => {
        const response = await fetch(url);
        if (!response.ok) throw Error();
        return response.json();
      }));
      const bodies = Object.assign({}, ...parts);
      fuse = new Fuse(entries.map(item => ({...item,content:bodies[item.permalink] || item.content})), options);
      full = true;
      if (visible) renderResults();
    } catch {
      if (visible && input.value.trim()) output.append(Object.assign(document.createElement("li"), {
        textContent:isChinese ? "正文加载失败，当前仅搜索标题和摘要。" : "Only titles and summaries available."
      }));
    } finally { fetching = false; }
  }
  let loading = false;
  let visible = false;
  let previouslyFocused;
  let previousOverflow;
  let timer;

  function showStatus(message) {
    const status = document.createElement("li");
    status.className = "px-3 py-2 text-sm text-neutral-500 dark:text-neutral-400";
    status.setAttribute("role", "status");
    status.textContent = message;
    output.replaceChildren(status);
  }

  // Fetch the engine and index in parallel on first use. Keep a successful
  // half across closing, reopening, or retrying the other request.
  let engineRequest, indexRequest;
  function loadEngine() {
    if (engineRequest) return engineRequest;
    const assets = document.getElementById("script-bundle").dataset;
    engineRequest = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = assets.fuse;
      script.integrity = assets.fuseIntegrity;
      script.onload = () => typeof window.Fuse === "function" ? resolve() : reject();
      script.onerror = () => {
        script.remove();
        reject();
      };
      document.head.appendChild(script);
    }).catch((error) => {
      engineRequest = null;
      throw error;
    });
    return engineRequest;
  }

  async function fetchIndex() {
    const base = wrapper.dataset.url.replace(/\/?$/, "/");
    const response = await fetch(base + "index.json");
    if (!response.ok) throw new Error("HTTP " + response.status);
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error("Invalid search index");
    return data;
  }

  async function loadIndex() {
    showStatus(isChinese ? "正在加载搜索索引…" : "Loading search index…");
    if (loading) return;
    loading = true;
    try {
      indexRequest ||= fetchIndex().catch((error) => {
        indexRequest = null;
        throw error;
      });
      const [data] = await Promise.all([indexRequest, loadEngine()]);
      entries = data;
      options = {
        shouldSort: true,
        ignoreLocation: true,
        threshold: 0,
        keys: [
          { name: "title", weight: 0.8 },
          { name: "section", weight: 0.2 },
          { name: "summary", weight: 0.6 },
          { name: "content", weight: 0.4 },
        ],
      };
      fuse = new Fuse(data, options);
    } catch {
      if (visible) {
        showStatus(isChinese ? "索引加载失败，请按回车重试。" : "Search failed to load. Press Enter to retry.");
      }
      return;
    } finally {
      loading = false;
    }
    // The user may have typed, cleared the field or closed the dialog while waiting.
    if (visible) renderResults();
  }

  function renderResults() {
    clearTimeout(timer);
    timer = null;
    const term = input.value.trim();
    output.replaceChildren();
    if (!term) return;

    clearTimeout(bodyTimer);
    if (!full) bodyTimer = setTimeout(loadBodies, 450);
    const results = fuse.search(term);
    if (!results.length) {
      showStatus(isChinese ? "没有匹配的结果" : "No results found");
      return;
    }

    const fragment = document.createDocumentFragment();
    for (const { item } of results) {
      const li = document.createElement("li");
      li.className = "mb-2";
      li.innerHTML = `
        <a class="flex items-center px-3 py-2 rounded-md appearance-none bg-neutral-100 dark:bg-neutral-700 focus:bg-primary-100 hover:bg-primary-100 dark:hover:bg-primary-900 dark:focus:bg-primary-900 focus:outline-dotted focus:outline-transparent focus:outline-2">
          <div class="grow">
            <div class="-mb-1 text-lg font-bold"></div>
            <div class="text-sm text-neutral-500 dark:text-neutral-400"></div>
            <div class="text-sm italic"></div>
          </div>
          <div class="ml-2 ltr:block rtl:hidden text-neutral-500">&rarr;</div>
          <div class="mr-2 ltr:hidden rtl:block text-neutral-500">&larr;</div>
        </a>`;
      const link = li.firstElementChild;
      link.href = item.externalUrl || item.permalink;
      const [title, meta, summary] = link.firstElementChild.children;
      title.textContent = item.title;
      if (item.externalUrl) {
        link.target = "_blank";
        link.rel = "noopener";
        const external = document.createElement("span");
        external.className = "text-xs ml-2 text-neutral-400 dark:text-neutral-500";
        external.textContent = item.externalUrl;
        title.append(external);
      }
      meta.textContent = [item.section, item.date].filter(Boolean).join(" · ");
      summary.textContent = item.summary || "";
      fragment.append(li);
    }
    output.append(fragment);
  }

  function openSearch() {
    if (visible) return;
    visible = true;
    outcomeSent = false;
    previouslyFocused = document.activeElement;
    previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    wrapper.style.visibility = "visible";
    input.focus();
    if (!fuse) loadIndex();
  }

  // Report only a resolved outcome, never the input, title or destination.
  let outcomeSent = false;
  function finishSearch(opened) {
    if (!visible || outcomeSent || !input.value.trim() || !fuse) return;
    const matched = !!output.querySelector("a");
    if (!matched && (!full || timer)) return;
    outcomeSent = true;
    try {
      const name = opened ? "site-search-open" : matched ? "site-search-dismiss" : "site-search-empty";
      window.umami?.track(name)?.catch?.(() => {});
    } catch { /* Analytics must not interfere with navigation. */ }
  }
  output.addEventListener("click", event => {
    if (event.target.closest("a")) finishSearch(true);
  });

  function closeSearch() {
    if (!visible) return;
    finishSearch(false);
    visible = false;
    clearTimeout(timer);
    document.body.style.overflow = previousOverflow;
    wrapper.style.visibility = "hidden";
    input.value = "";
    output.replaceChildren();
    // WebKit may leave focus in the hidden input when the opener was the body.
    if (wrapper.contains(document.activeElement)) document.activeElement.blur();
    previouslyFocused?.focus();
  }

  document.getElementById("search-button")?.addEventListener("click", openSearch);
  document.getElementById("search-button-mobile")?.addEventListener("click", openSearch);
  document.getElementById("close-search-button").addEventListener("click", closeSearch);
  wrapper.addEventListener("click", event => {
    if (!modal.contains(event.target)) closeSearch();
  });

  input.addEventListener("input", () => {
    if (!visible || loading) return;
    if (!fuse) return loadIndex();
    clearTimeout(timer);
    output.replaceChildren();
    if (input.value.trim()) timer = setTimeout(renderResults, 100);
  });

  input.form.addEventListener("submit", event => {
    event.preventDefault();
    if (!visible || loading) return;
    if (!fuse) return loadIndex();
    renderResults();
    output.querySelector("a")?.focus();
  });

  document.addEventListener("keydown", event => {
    if (event.isComposing) return;
    const active = document.activeElement;
    if (event.key === "/" && !visible && !active.matches("input, textarea") && !active.isContentEditable) {
      event.preventDefault();
      openSearch();
    } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      visible ? closeSearch() : openSearch();
    } else if (visible && event.key === "Escape") {
      closeSearch();
    } else if (visible && event.key === "Tab") {
      const focusable = modal.querySelectorAll('a[href], button, input, [tabindex="0"]');
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!modal.contains(active) || active === (event.shiftKey ? first : last)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    } else if (visible && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      if (active === input && fuse && !output.firstElementChild) renderResults();
      const links = Array.from(output.querySelectorAll("a"));
      if (!links.length) return;
      event.preventDefault();
      const choices = [input, ...links];
      const next = choices.indexOf(active) + (event.key === "ArrowDown" ? 1 : -1);
      choices[Math.max(0, Math.min(next, links.length))].focus();
    }
  });
})();
