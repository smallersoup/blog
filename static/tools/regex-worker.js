self.onmessage = ({ data: { value, action, pattern, flags, replacement } }) => {
  try {
    const rule = new RegExp(pattern, flags);
    if (action === "code") {
      postMessage({ text: `const pattern = new RegExp(${JSON.stringify(pattern)}, ${JSON.stringify(flags)});\nconst match = pattern.exec(text);` });
    } else if (action === "replace") {
      postMessage({ text: value.replace(rule, replacement) });
    } else {
      const global = new RegExp(rule.source, rule.global ? rule.flags : rule.flags + "g");
      const matches = [];
      for (const hit of value.matchAll(global)) {
        if (matches.length === 1000) break;
        matches.push({ index: hit.index, match: hit[0], groups: hit.slice(1), named: hit.groups });
        if (!rule.global) break;
      }
      postMessage({ text: JSON.stringify(matches, null, 2) });
    }
  } catch (error) {
    postMessage({ error: error.message });
  }
};
