import { t } from "./locale.js";
import "./install.js";
import { mountFullscreen } from "./fullscreen.js";
import { mountFlow } from "./flow.js";
document.addEventListener("DOMContentLoaded", mountFlow);
import { mountPreferences } from "./catalog-preferences.js";

document.addEventListener("DOMContentLoaded", () => {
  if (!document.querySelector("main > :is(form, section)[hidden]")) {
    mountFullscreen(document.getElementById("tool-fullscreen"));
  }
  const root = document.documentElement;
  const themeToggle = document.getElementById("theme-toggle");
  const themeColor = document.querySelector('meta[name="theme-color"]');
  function applyTheme(theme) {
    root.dataset.theme = theme === "dark" || theme === "light" ? theme : root.dataset.defaultAppearance;
    themeToggle.title = root.dataset.theme === "dark" ? t("切换到浅色主题", "Switch to light mode") : t("切换到深色主题", "Switch to dark mode");
    themeToggle.setAttribute("aria-label", themeToggle.title);
    themeColor.content = getComputedStyle(root).getPropertyValue("--page").trim();
    document.dispatchEvent(new Event("toolbox-theme-change"));
  }
  applyTheme(root.dataset.theme);
  themeToggle.hidden = false;
  themeToggle.addEventListener("click", () => {
    applyTheme(root.dataset.theme === "dark" ? "light" : "dark");
    try { localStorage.setItem("appearance", root.dataset.theme); } catch {}
  });
  window.addEventListener("storage", event => {
    if (event.key === "appearance" || event.key === null) applyTheme(event.newValue);
  });
  window.addEventListener("pageshow", event => {
    if (event.persisted) {
      try { applyTheme(localStorage.getItem("appearance")); } catch {}
    }
  });

  const menu = document.getElementById("choice-menu");
  const search = menu.querySelector("input");
  const list = document.getElementById("choice-list");
  const empty = menu.querySelector("[role=status]");
  const findTool = document.getElementById("find-tool");
  const heroSearch = document.getElementById("hero-search");
  const destinations = document.getElementById("tool-destinations").content.querySelector("select");
  mountPreferences(destinations);
  let trigger;
  let source;
  let active;
  let searchTracked;
  let rankOptions;
  let loadingSearch;
  function loadSearch() {
    loadingSearch ||= import(findTool.dataset.searchModule).then(module => {
      rankOptions = module.rankOptions;
      if (source === destinations && trigger && search.value) filterOptions();
    }).catch(() => { loadingSearch = undefined; });
    return loadingSearch;
  }

  function closeMenu(restoreFocus = true, opened = false) {
    if (!trigger) return;
    // One final outcome per search dialog. Ignore empty and incomplete searches.
    if (source === destinations && searchTracked && search.value.trim()) {
      if (opened) window.trackToolEvent?.("tool-search-open");
      else if (rankOptions) window.trackToolEvent?.(active ? "tool-search-dismiss" : "tool-search-empty");
    }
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
    const width = Math.min(innerWidth - 24, Math.max(rect.width, source === destinations ? 400 : 280));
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
    const ranked = rankOptions && source === destinations && query;
    for (const option of ranked ? rankOptions(source.options, query) : source.options) {
      if (option.matches(":disabled") || option.hidden) continue;
      const group = option.closest("optgroup")?.label;
      const keywords = [option.label, option.value, group].join(" ").toLowerCase();
      if (!ranked && !terms.every(term => keywords.includes(term))) continue;
      if (!ranked && group && group !== previousGroup) {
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
      const start = ranked ? option.label.toLowerCase().indexOf(query) : -1;
      if (start < 0) {
        row.textContent = option.label;
      } else {
        const mark = document.createElement("mark");
        mark.textContent = option.label.slice(start, start + query.length);
        row.append(option.label.slice(0, start), mark, option.label.slice(start + query.length));
      }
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
    searchTracked = false;
    if (select === destinations) loadSearch();
    button.setAttribute("aria-expanded", "true");
    search.value = "";
    search.placeholder = t("搜索", "Search ") + name;
    search.setAttribute("aria-label", search.placeholder);
    list.setAttribute("aria-label", name);
    menu.hidden = false;
    filterOptions();
    search.focus({ preventScroll: true });
  }

  function choose(row) {
    if (!row) return;
    const option = source.options[row.dataset.index];
    closeMenu(true, true);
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
    const name = label?.firstChild.textContent.trim() || t("选项", "options");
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
      button.textContent = select.selectedOptions[0]?.label || t("请选择", "Select an option");
      button.setAttribute("aria-label", name + t("，", ", ") + button.textContent);
    }
    sync();
    select.addEventListener("change", sync);
    connect(button, select, name);
  }

  findTool.hidden = false;
  connect(findTool, destinations, t("工具", "tools"));
  if (heroSearch) {
    heroSearch.disabled = false;
    connect(heroSearch, destinations, t("工具", "tools"));
  }
  search.addEventListener("input", () => {
    if (source === destinations && !searchTracked && search.value.trim()) {
      searchTracked = true;
      window.trackToolEvent?.("tool-search");
    }
    filterOptions();
  });
  for (const link of document.querySelectorAll("#download, #save-image")) {
    link.addEventListener("click", () => window.trackToolEvent?.("tool-download"));
  }
  list.addEventListener("mousedown", event => event.preventDefault());
  list.addEventListener("click", event => choose(event.target.closest("[role=option]")));
  search.addEventListener("keydown", async event => {
    if (event.isComposing) return;
    if (event.key === "Tab") return closeMenu();
    if (!["ArrowUp", "ArrowDown", "Enter", "Escape"].includes(event.key)) return;
    event.preventDefault();
    if (event.key === "Escape") return closeMenu();
    if (event.key === "Enter") {
      if (source === destinations && trigger && search.value && !rankOptions) {
        const query = search.value;
        await loadingSearch;
        if (!trigger || source !== destinations || search.value !== query) return;
      }
      return choose(active);
    }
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
  const run = document.querySelector("main button.primary, #guest-feedback");
  if (run) {
    const hint = document.getElementById("run-key");
    hint.firstElementChild.textContent = run.textContent.trim();
    hint.hidden = false;
  }
  if (/Mac|iPhone|iPad/.test(navigator.platform)) {
    for (const key of guide.querySelectorAll("[data-modifier]")) key.textContent = "⌘";
  }

  document.addEventListener("keydown", event => {
    if (event.defaultPrevented || event.isComposing || event.altKey || event.repeat || guide.open || document.getElementById("input-editor")?.open) return;
    const typing = event.target.matches("input, textarea, select") || event.target.isContentEditable;
    const modifier = event.ctrlKey || event.metaKey;
    if (modifier && event.key.toLowerCase() === "k" && !event.shiftKey) {
      event.preventDefault();
      openMenu(findTool, destinations, t("工具", "tools"));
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
