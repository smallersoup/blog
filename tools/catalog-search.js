import aliases from "./search-aliases.json";
import pinyin from "./search-pinyin.json";

const normalize = text => text.normalize("NFKC").toLowerCase().trim();

// Accept one insertion, deletion, substitution or adjacent transposition.
function near(a, b) {
  if (a.length < 4 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length < b.length) return a.slice(i) === b.slice(i + 1);
  if (a.length > b.length) return a.slice(i + 1) === b.slice(i);
  return a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

export function rankOptions(options, query) {
  const terms = normalize(query).split(/\s+/);
  function score(option) {
    const names = [option.value, normalize(option.label)];
    if (names.includes(normalize(query))) return 1000;
    const keywords = normalize([aliases[option.value], pinyin[option.value]].join(" ")).split(/\s+/);
    const category = option.parentElement.label || "";
    let total = 0;
    for (const term of terms) {
      let best = 0;
      for (const [word, weight] of [...names.map(v => [v, 10]), ...keywords.map(v => [v, 6]), [category, 1]]) {
        if (word === term) best = Math.max(best, 60 + weight);
        else if (word.startsWith(term)) best = Math.max(best, 40 + weight);
        else if (word.includes(term)) best = Math.max(best, 20 + weight);
        else if (near(term, word)) best = Math.max(best, weight);
      }
      if (!best) return 0;
      total += best;
    }
    return total;
  }
  return Array.from(options, option => ({ option, score: score(option) }))
    .filter(result => result.score > 0).sort((a, b) => b.score - a.score)
    .map(result => result.option);
}
