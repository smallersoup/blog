const supported = {
  b: "strong", i: "em", u: "u", s: "s", quote: "blockquote",
  code: "pre", list: "ul", "*": "li", url: "a", img: "img",
};
const htmlTags = new Map([
  ...Object.entries(supported).map(([code, tag]) => [tag, code]),
  ["b", "b"], ["i", "i"], ["del", "s"], ["ol", "list"], ["code", "code"],
]);
const escaped = (text) => String(text).replace(/[&<>"']/g, (char) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

function publicUrl(text) {
  try {
    const url = new URL(text);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

function htmlToBbcode(html) {
  const template = document.createElement("template");
  template.innerHTML = html;
  function read(node) {
    if (node.nodeType === 3) return node.textContent;
    if (node.nodeType !== 1) return "";
    const name = node.localName;
    if (["script", "style", "template"].includes(name)) return "";
    if (name === "br") return "\n";
    if (name === "img") {
      const src = publicUrl(node.getAttribute("src"));
      return src ? `[img]${src}[/img]` : "";
    }
    if (name === "pre") return `[code]${node.textContent}[/code]`;
    const children = Array.from(node.childNodes, read).join("");
    if (name === "a") {
      const link = publicUrl(node.getAttribute("href"));
      return link ? `[url=${link.replace(/\]/g, "%5D")}]${children}[/url]` : children;
    }
    if (name === "p" || name === "div") return children + "\n";
    const tag = htmlTags.get(name);
    if (tag === "list") return `[list${name === "ol" ? "=1" : ""}]${children}[/list]`;
    return tag ? `[${tag}]${children}[/${tag}]` : children;
  }
  return Array.from(template.content.childNodes, read).join("");
}

function bbcodeToHtml(value) {
  const nodes = [{ name: "", children: [] }];
  const tags = /\[(\/?)([a-z]+|\*)(?:=([^\]]*))?\]/gi;
  let end = 0;
  for (const match of value.matchAll(tags)) {
    const [literal, closing, label, arg] = match;
    const key = label.toLowerCase();
    const current = nodes.at(-1);
    current.children.push(value.slice(end, match.index));
    end = match.index + literal.length;
    if (closing && current.name === key) nodes.pop();
    else if (!closing && Object.hasOwn(supported, key) && current.name !== "code" && nodes.length < 80) {
      if (key === "*" && current.name === "*") nodes.pop();
      if (key === "*" && nodes.at(-1).name !== "list") {
        nodes.at(-1).children.push(literal);
        continue;
      }
      const node = { name: key, arg, children: [] };
      nodes.at(-1).children.push(node);
      nodes.push(node);
    } else if (closing && key === "list" && current.name === "*") {
      nodes.pop();
      nodes.pop();
    } else {
      current.children.push(literal);
    }
  }
  nodes.at(-1).children.push(value.slice(end));
  function render(node) {
    if (typeof node === "string") return escaped(node);
    const children = node.children.map(render).join("");
    if (!node.name) return children;
    if (node.name === "url" || node.name === "img") {
      const plain = node.children.filter((part) => typeof part === "string").join("");
      const url = publicUrl(node.arg || plain);
      if (!url) return children;
      return node.name === "url" ? `<a href="${escaped(url)}">${children}</a>` : `<img src="${escaped(url)}" alt="">`;
    }
    const tag = node.name === "list" && node.arg ? "ol" : supported[node.name];
    return `<${tag}>${children}</${tag}>`;
  }
  return render(nodes[0]);
}

export function bbcode(value, { action }) {
  return action === "html" ? bbcodeToHtml(value) : htmlToBbcode(value);
}
