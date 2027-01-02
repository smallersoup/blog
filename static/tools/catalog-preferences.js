import { t } from "./locale.js";
export function mountPreferences(destinations) {
  const tools = new Map(Array.from(destinations.options, option => [option.value, option]));
  const current = document.body.dataset.tool;
  const button = document.getElementById("favorite-tool");
  const stars = document.querySelectorAll("[data-favorite]");
  const prefix = "toolbox.";
  function read(name) {
    try {
      const values = JSON.parse(localStorage.getItem(prefix + name));
      if (Array.isArray(values)) return [...new Set(values.filter(value => tools.has(value)))];
    } catch {}
    return [];
  }
  function write(name, values) {
    try { localStorage.setItem(prefix + name, JSON.stringify(values)); } catch {}
  }
  function render() {
    for (const name of ["favorites", "recent"]) {
      const values = read(name);
      const area = document.getElementById("tools-" + name);
      if (area) {
        area.hidden = !values.length;
        area.querySelector(".tool-tabs").replaceChildren(...values.map(value => {
          const link = document.createElement("a");
          link.href = tools.get(value).dataset.url;
          link.textContent = tools.get(value).label;
          return link;
        }));
      }
      if (name === "favorites") {
        for (const star of stars) {
          const active = values.includes(star.dataset.favorite);
          star.hidden = false;
          star.setAttribute("aria-pressed", String(active));
          star.textContent = active ? "★" : "☆";
        }
      }
      if (name === "favorites" && button) {
        const saved = values.includes(current);
        button.setAttribute("aria-pressed", String(saved));
        button.textContent = saved ? t("取消收藏", "Remove from favorites") : t("收藏工具", "Add to favorites");
        button.hidden = false;
      }
    }
  }
  if (tools.has(current)) {
    write("recent", [current, ...read("recent").filter(value => value !== current)].slice(0, 12));
    button?.addEventListener("click", () => toggleFavorite(current));
  }
  function toggleFavorite(key) {
    const favorites = read("favorites");
    const removing = favorites.includes(key);
    write("favorites", removing ? favorites.filter(value => value !== key) : [key, ...favorites]);
    if (!removing && read("favorites").includes(key)) window.trackToolEvent?.("tool-favorite", key);
    render();
  }
  for (const star of stars) {
    star.addEventListener("click", () => toggleFavorite(star.dataset.favorite));
  }
  document.getElementById("clear-recent")?.addEventListener("click", () => {
    write("recent", []);
    render();
  });
  render();
  window.addEventListener("pageshow", render);
  window.addEventListener("storage", event => {
    if (!event.key || event.key.startsWith(prefix)) render();
  });
}
