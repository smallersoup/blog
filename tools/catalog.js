const search = document.getElementById("tool-search");
const sections = document.querySelectorAll(".tool-category");
const empty = document.getElementById("tool-empty");

search.addEventListener("input", () => {
  const terms = search.value.trim().toLowerCase().split(/\s+/);
  let count = 0;
  for (const section of sections) {
    let matches = 0;
    for (const card of section.querySelectorAll(".tool-card")) {
      const text = `${card.dataset.key} ${card.textContent} ${section.querySelector("h3").textContent}`.toLowerCase();
      card.hidden = !terms.every((term) => text.includes(term));
      if (!card.hidden) matches++;
    }
    section.hidden = matches === 0;
    count += matches;
  }
  empty.hidden = count > 0;
});
document.getElementById("tool-search-label").hidden = false;
