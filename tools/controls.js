document.addEventListener("DOMContentLoaded", () => {
  const menu = document.getElementById("choice-menu");
  const search = menu.querySelector("input");
  const list = document.getElementById("choice-list");
  const empty = menu.querySelector("[role=status]");
  const findTool = document.getElementById("find-tool");
  const destinations = document.getElementById("tool-destinations").content.querySelector("select");
  let trigger;
  let source;
  let active;

  function closeMenu(restoreFocus = true) {
    if (!trigger) return;
    menu.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    if (restoreFocus) trigger.focus({ preventScroll: true });
    trigger = null;
  }

  function positionMenu() {
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const viewport = window.visualViewport;
    const top = viewport?.offsetTop || 0;
    const bottom = top + (viewport?.height || innerHeight);
    const width = Math.min(innerWidth - 24, Math.max(rect.width, trigger === findTool ? 400 : 280));
    const below = bottom - rect.bottom - 18;
    const above = rect.top - top - 18;
    const flip = below < 310 && above > below;
    const height = Math.min(bottom - top - 24, Math.max(180, flip ? above : below));
    menu.style.width = width + "px";
    menu.style.left = Math.max(12, Math.min(rect.left, innerWidth - width - 12)) + "px";
    menu.style.maxHeight = height + "px";
    const y = flip ? rect.top - menu.offsetHeight - 6 : rect.bottom + 6;
    menu.style.top = Math.max(top + 12, Math.min(y, bottom - menu.offsetHeight - 12)) + "px";
  }

  function highlight(row) {
    active?.classList.remove("highlight");
    active = row;
    if (!row) {
      search.removeAttribute("aria-activedescendant");
      return;
    }
    row.classList.add("highlight");
    search.setAttribute("aria-activedescendant", row.id);
    row.scrollIntoView({ block: "nearest" });
  }

  function filterOptions() {
    const query = search.value.toLowerCase().trim();
    const terms = query.split(/\s+/);
    const results = document.createDocumentFragment();
    let exactMatch;
    let previousGroup;
    for (const option of source.options) {
      if (option.matches(":disabled") || option.hidden) continue;
      const group = option.closest("optgroup")?.label;
      const keywords = [option.label, option.value, group].join(" ").toLowerCase();
      if (!terms.every(term => keywords.includes(term))) continue;
      if (group && group !== previousGroup) {
        const heading = document.createElement("div");
        heading.className = "choice-group";
        heading.textContent = group;
        heading.setAttribute("role", "presentation");
        results.append(heading);
      }
      previousGroup = group;
      const row = document.createElement("div");
      row.id = "choice-" + option.index;
      row.dataset.index = option.index;
      row.setAttribute("role", "option");
      row.setAttribute("aria-selected", source !== destinations && option.selected);
      row.textContent = option.label;
      if (query && [option.label, option.value].some(value => value.toLowerCase() === query)) {
        exactMatch = row;
      }
      results.append(row);
    }
    list.replaceChildren(results);
    empty.hidden = !!list.childElementCount;
    positionMenu();
    const selected = !query && list.querySelector('[aria-selected="true"]');
    highlight(exactMatch || selected || list.querySelector("[role=option]"));
  }

  function openMenu(button, select, name) {
    if (trigger === button) return closeMenu();
    closeMenu(false);
    trigger = button;
    source = select;
    button.setAttribute("aria-expanded", "true");
    search.value = "";
    search.placeholder = "搜索" + name;
    search.setAttribute("aria-label", search.placeholder);
    list.setAttribute("aria-label", name);
    menu.hidden = false;
    filterOptions();
    search.focus({ preventScroll: true });
  }

  function choose(row) {
    if (!row) return;
    const option = source.options[row.dataset.index];
    closeMenu();
    if (source === destinations) {
      location.assign(option.dataset.url);
    } else if (!option.selected) {
      source.selectedIndex = option.index;
      source.dispatchEvent(new Event("input", { bubbles: true }));
      source.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }

  function connect(button, select, name) {
    button.setAttribute("aria-haspopup", "listbox");
    button.setAttribute("aria-controls", list.id);
    button.setAttribute("aria-expanded", "false");
    button.addEventListener("click", () => openMenu(button, select, name));
    button.addEventListener("keydown", event => {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        openMenu(button, select, name);
      }
    });
  }

  for (const select of document.querySelectorAll("main select:not([multiple])")) {
    const label = select.labels[0];
    const name = label?.firstChild.textContent.trim() || "选项";
    const button = document.createElement("button");
    button.type = "button";
    button.id = select.id + "-trigger";
    button.className = "choice-trigger";
    if (label) label.htmlFor = button.id;
    select.classList.add("visually-hidden");
    select.setAttribute("aria-hidden", "true");
    select.tabIndex = -1;
    select.after(button);
    function sync() {
      button.textContent = select.selectedOptions[0]?.label || "请选择";
      button.setAttribute("aria-label", name + "，" + button.textContent);
    }
    sync();
    select.addEventListener("change", sync);
    connect(button, select, name);
  }

  findTool.hidden = false;
  connect(findTool, destinations, "工具");
  search.addEventListener("input", filterOptions);
  list.addEventListener("mousedown", event => event.preventDefault());
  list.addEventListener("click", event => choose(event.target.closest("[role=option]")));
  search.addEventListener("keydown", event => {
    if (event.isComposing) return;
    if (event.key === "Tab") return closeMenu();
    if (!["ArrowUp", "ArrowDown", "Enter", "Escape"].includes(event.key)) return;
    event.preventDefault();
    if (event.key === "Escape") return closeMenu();
    if (event.key === "Enter") return choose(active);
    const rows = [...list.querySelectorAll("[role=option]")];
    const step = event.key === "ArrowDown" ? 1 : -1;
    if (rows.length) highlight(rows[(rows.indexOf(active) + step + rows.length) % rows.length]);
  });
  function dismissOutside(event) {
    if (trigger && !trigger.contains(event.target) && !menu.contains(event.target)) closeMenu(false);
  }
  document.addEventListener("pointerdown", dismissOutside);
  document.addEventListener("focusin", dismissOutside);
  window.addEventListener("resize", positionMenu);
  window.addEventListener("scroll", positionMenu);
  window.visualViewport?.addEventListener("resize", positionMenu);

  const guide = document.getElementById("key-guide");
  const help = document.getElementById("show-keys");
  help.hidden = false;
  help.addEventListener("click", () => guide.showModal());
  const run = document.querySelector("main button.primary");
  if (run) {
    const hint = document.getElementById("run-key");
    hint.firstElementChild.textContent = run.textContent.trim();
    hint.hidden = false;
  }
  if (/Mac|iPhone|iPad/.test(navigator.platform)) {
    for (const key of guide.querySelectorAll("[data-modifier]")) key.textContent = "⌘";
  }

  document.addEventListener("keydown", event => {
    if (event.defaultPrevented || event.isComposing || event.altKey || event.repeat || guide.open) return;
    const typing = event.target.matches("input, textarea, select") || event.target.isContentEditable;
    const modifier = event.ctrlKey || event.metaKey;
    if (modifier && event.key.toLowerCase() === "k" && !event.shiftKey) {
      event.preventDefault();
      openMenu(findTool, destinations, "工具");
    } else if (trigger) {
      return;
    } else if (modifier && event.key === "Enter" && !event.shiftKey && run?.getClientRects().length && !run.matches(":disabled")) {
      event.preventDefault();
      run.click();
    } else if (!modifier && !typing && event.key === "/") {
      event.preventDefault();
      findTool.click();
    } else if (!modifier && !typing && event.key === "?") {
      event.preventDefault();
      guide.showModal();
    }
  });
});

// Store only tool identifiers and visit counts. A disabled store must not block any tool.
(() => {
  const star = document.getElementById("favorite");
  const panel = document.getElementById("personal");
  if (!star && !panel) return;
  const key = "toolbox.library.v1";
  try {
    const read = () => JSON.parse(localStorage.getItem(key) || '{"favorites":[],"visits":{}}');
    function update(change) {
      const state = read();
      change(state);
      localStorage.setItem(key, JSON.stringify(state));
      render();
    }
    function render() {
      const { favorites, visits } = read();
      if (star) {
        const active = favorites.includes(star.dataset.slug);
        star.textContent = active ? "★ 已收藏" : "☆ 收藏";
        star.setAttribute("aria-pressed", active);
        star.hidden = false;
        return;
      }
      const mode = panel.querySelector('[aria-pressed="true"]').dataset.list;
      const list = document.getElementById("personal-list");
      const choices = new Map([...document.querySelectorAll(".tool-card")].map(el => [el.dataset.key, el]));
      const ids = mode === "favorite" ? favorites : Object.keys(visits).sort((a,b) =>
        (mode === "popular" && visits[b].count - visits[a].count) || visits[b].time - visits[a].time
      ).slice(0,10);
      list.replaceChildren();
      for (const slug of ids) {
        const card = choices.get(slug);
        if (!card) continue;
        const link = document.createElement("a");
        link.href = card.href;
        link.textContent = card.querySelector("h4").textContent;
        if (mode === "popular") link.textContent += " · " + visits[slug].count + " 次";
        list.append(link);
      }
      if (!list.childElementCount) list.textContent = mode === "favorite"
        ? "打开工具，点「☆ 收藏」即可固定在这里。仅保存在本浏览器。"
        : "按本浏览器打开工具的次数与时间排列，最多展示 10 项。";
      document.getElementById("clear-history").hidden = mode === "favorite" || !ids.length;
      panel.hidden = false;
    }
    if (star) {
      const slug = star.dataset.slug;
      update(state => {
        state.visits[slug] = {count: (state.visits[slug]?.count || 0) + 1, time: Date.now()};
      });
      star.onclick = () => update(state => {
        state.favorites = state.favorites.includes(slug)
          ? state.favorites.filter(item => item !== slug) : [slug, ...state.favorites];
      });
    } else {
      const tabs = panel.querySelectorAll("[data-list]");
      for (const tab of tabs) tab.onclick = () => {
        for (const button of tabs) button.setAttribute("aria-pressed", button === tab);
        render();
      };
      document.getElementById("clear-history").onclick = () => {
        if (confirm("清空本机常用榜和最近打开记录？收藏会保留。")) update(state => { state.visits = {}; });
      };
      render();
    }
    window.addEventListener("pageshow", render);
    window.addEventListener("storage", event => { if (event.key === key) render(); });
  } catch { /* Private browsing may disable localStorage. */ }
})();
