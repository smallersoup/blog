export function mountPreferences(destinations) {
  const tools = new Map(Array.from(destinations.options, option => [option.value, option]));
  const current = document.body.dataset.tool;
  const button = document.getElementById("favorite-tool");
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
      if (name === "favorites" && button) {
        const saved = values.includes(current);
        button.setAttribute("aria-pressed", String(saved));
        button.textContent = saved ? "取消收藏" : "收藏工具";
        button.hidden = false;
      }
    }
  }
  if (tools.has(current)) {
    write("recent", [current, ...read("recent").filter(value => value !== current)].slice(0, 12));
    button?.addEventListener("click", () => {
      const favorites = read("favorites");
      write("favorites", favorites.includes(current)
        ? favorites.filter(value => value !== current)
        : [current, ...favorites]);
      render();
    });
  }
  render();
  window.addEventListener("pageshow", render);
  window.addEventListener("storage", event => {
    if (!event.key || event.key.startsWith(prefix)) render();
  });
}
