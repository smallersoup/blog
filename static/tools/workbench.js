import { byId, copyText, downloadFile } from "./common.js";
import { jwt, struct, check, compose, format, curl } from "./workbench-data.js";
const en = document.documentElement.lang === "en";
const t = (zh, english) => (en ? english : zh);
const key = document.body.dataset.tool;
const examples = {
  jwt: "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJkZW1vIiwiZXhwIjoxODkzNDU2MDAwfQ.demo",
  "json-go": '{"user_id":1,"roles":["admin"],"profile":{"active":true}}',
  "k8s-check":
    "apiVersion: v1\nkind: Pod\nmetadata:\n  name: web\nspec:\n  containers:\n    - name: web\n      image: nginx:alpine",
  "compose-k8s":
    'services:\n  web:\n    image: nginx:alpine\n    ports: ["8080:80"]',
  "nginx-format": "server { listen 80; location / { proxy_pass http://app; } }",
  promql:
    'sum(rate(http_requests_total{job="api",code="200"}[5m])) by (instance)',
  "curl-code":
    'curl https://example.org/api -H "Accept: application/json" -d "page=1"',
  mermaid: "flowchart LR\n  A[Browser] --> B[Gateway]\n  B --> C[Service]",
  "wechat-md":
    "# Kubeinfo\n\n## Kubernetes\n\n**Deployment** · Service\n\n> kubectl get pods",
};
async function jpeg(file, kb) {
  if (!file || !(kb >= 1))
    throw Error(
      t("请选择图片并填写目标大小", "Choose an image and a target size"),
    );
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  try {
    let scale = Math.min(1, 4096 / Math.max(bitmap.width, bitmap.height));
    for (let step = 0; step < 34; step++, scale *= 0.75) {
      canvas.width = Math.max(1, Math.floor(bitmap.width * scale));
      canvas.height = Math.max(1, Math.floor(bitmap.height * scale));
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      let low = 0.2,
        high = 0.98,
        best;
      for (let i = 0; i < 9; i++) {
        const q = i === 0 ? high : i === 1 ? low : (low + high) / 2;
        const blob = await new Promise((resolve) =>
          canvas.toBlob(resolve, "image/jpeg", q),
        );
        if (!blob) throw Error("JPEG");
        if (blob.size <= kb * 1000) {
          best = blob;
          low = q;
          if (!i) break;
        } else {
          high = q;
          if (i === 1) break;
        }
      }
      if (best)
        return {
          blob: best,
          text:
            canvas.width + " × " + canvas.height + " · " + best.size + " bytes",
        };
    }
    throw Error(t("请增大目标大小", "Increase the target size"));
  } finally {
    bitmap.close();
  }
}

async function wechat(text) {
  const { Marked } = await import("./vendor/documents.mjs");
  const parser = new Marked({ renderer: { html: () => "", image: () => "" } });
  // Use an inert template and build new nodes without input attributes or URLs.
  const template = document.createElement("template");
  template.innerHTML = parser.parse(text);
  const styles = {
    h1: "font-size:24px;color:#184b39",
    h2: "border-left:4px solid #238461;padding-left:10px;font-size:20px",
    h3: "font-size:18px",
    blockquote: "background:#eef6f2;padding:12px;margin:12px 0;color:#355446",
    p: "margin:14px 0",
    pre: "white-space:pre-wrap;background:#eff3f2;padding:12px",
    code: "color:#96542c",
    strong: "color:#184b39",
    em: "",
    ul: "",
    ol: "",
    li: "",
    br: "",
    hr: "",
    del: "",
  };
  function append(parent, nodes) {
    for (const node of nodes) {
      if (node.nodeType === 3) parent.append(node.data);
      else if (Object.hasOwn(styles, node.localName)) {
        const child = document.createElement(node.localName);
        child.style.cssText = styles[node.localName];
        append(child, node.childNodes);
        parent.append(child);
      } else if (node.nodeType === 1) parent.append(node.textContent);
    }
  }
  const preview = document.createElement("section");
  preview.style.cssText =
    "background:white;color:#26362f;line-height:1.8;font-size:16px;padding:16px;overflow-wrap:anywhere";
  append(preview, template.content.childNodes);
  return { preview, text: preview.outerHTML };
}

function diagram(text) {
  const preview = document.createElement("iframe");
  preview.title = "Mermaid";
  preview.setAttribute("sandbox", "allow-scripts");
  preview.style.cssText = "width:100%;height:420px;border:0;background:white";
  const script = new URL(byId("bench").dataset.renderer, location.origin);
  const source = JSON.stringify(text).replaceAll("<", "\\u003c");
  preview.srcdoc = `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' ${script.origin}${script.pathname}; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'"><body><div id="chart"></div><script src="${script.href}"></script><script>
  (async()=>{const chart=document.getElementById('chart');try{
    mermaid.initialize({startOnLoad:false,securityLevel:"strict"});
    chart.innerHTML=(await mermaid.render('graph1',${source})).svg;
  }catch(e){chart.textContent=e.message;}})()</script>`;
  return { preview, text };
}

function mount() {
  const form = byId("bench"),
    source = byId("source"),
    out = byId("result"),
    report = byId("report");
  const copy = byId("copy-result"),
    save = byId("save-result"),
    sample = byId("sample");
  const fields = [];
  function field(name, type, value) {
    const label = document.createElement("label");
    label.append(name);
    const el = document.createElement(type === "select" ? "select" : "input");
    el.id = "option-" + fields.length;
    if (type === "select") for (const v of value) el.add(new Option(v, v));
    else if (type === "checkbox") {
      el.type = type;
      el.checked = value;
      label.className = "check";
    } else {
      el.type = type;
      el.value = value;
    }
    label.append(el);
    byId("fields").append(label);
    fields.push(el);
    return el;
  }
  if (examples[key]) {
    source.placeholder = examples[key];
    sample.onclick = () => {
      source.value = examples[key];
      clear();
      source.focus();
    };
  } else sample.hidden = byId("source-label").hidden = true;
  if (key === "chmod") {
    for (const who of t(
      ["所有者", "用户组", "其他"],
      ["Owner", "Group", "Other"],
    )) {
      for (const [i, right] of t(
        ["读", "写", "执行"],
        ["read", "write", "execute"],
      ).entries()) {
        field(who + " " + right, "checkbox", !i || fields.length === 1);
      }
    }
  }
  if (key === "cron-builder") {
    const labels = t(
      ["分钟", "小时", "日期", "月份", "星期 (0 = 周日)"],
      ["Minute", "Hour", "Day", "Month", "Weekday (0 = Sun)"],
    );
    [60, 24, 31, 12, 7].forEach((n, i) => {
      const options = Array.from(
        { length: n },
        (_, k) => k + Number(i === 2 || i === 3),
      );
      if (!i) options.unshift("*/5", "*/10", "*/15", "*/30");
      if (i === 4) options.unshift("1-5", "0,6");
      field(labels[i], "select", ["*", ...options]);
    });
  }
  if (key === "curl-code")
    field(t("语言", "Language"), "select", ["Python", "Go", "Java"]);
  if (key === "image-kb") {
    field(t("静态图片", "Still image"), "file", "").accept =
      "image/png,image/jpeg,image/webp";
    field(t("目标 KB", "Target KB"), "number", 100).min = 1;
  }
  let revision = 0,
    blob;
  function clear() {
    revision++;
    window.offerResult?.(null);
    blob = null;
    out.value = "";
    report.textContent = "";
    byId("rendered").replaceChildren();
    copy.disabled = save.disabled = true;
  }
  form.addEventListener("input", clear);
  form.addEventListener("change", (e) => {
    if (fields.includes(e.target)) clear();
  });
  async function run() {
    const text = source.value.trim();
    if (examples[key] && (!text || text.length > 500000))
      throw Error(
        t("请输入 1 到 500000 个字符", "Enter 1 to 500000 characters"),
      );
    switch (key) {
      case "jwt":
        return jwt(text);
      case "json-go":
        return struct(text);
      case "compose-k8s":
        return compose(text);
      case "k8s-check":
        return check(text);
      case "nginx-format":
      case "promql":
        return format(text, key === "promql");
      case "curl-code":
        return curl(text, fields[0].value);
      case "wechat-md":
        return wechat(text);
      case "mermaid":
        return diagram(text);
      case "image-kb":
        return jpeg(fields[0].files[0], +fields[1].value);
      case "chmod": {
        const mode = fields
          .reduce((n, f) => n * 2 + Number(f.checked), 0)
          .toString(8)
          .padStart(3, "0");
        return (
          "chmod " +
          mode +
          " file\n" +
          fields.map((f, i) => (f.checked ? "rwx"[i % 3] : "-")).join("")
        );
      }
      case "cron-builder": {
        const expr = fields.map((f) => f.value).join(" ");
        const day = Number(fields[2].value),
          month = Number(fields[3].value);
        if (
          day &&
          month &&
          fields[4].value === "*" &&
          day > new Date(2024, month, 0).getDate()
        )
          throw Error(
            t("所选月份没有这一天", "Day does not exist in this month"),
          );
        const { parseCronExpression } = await import("./vendor/cron.mjs");
        return (
          expr +
          "\n" +
          parseCronExpression(expr)
            .getNextDates(5)
            .map((d) => d.toLocaleString(en ? "en" : "zh-CN"))
            .join("\n")
        );
      }
    }
  }
  form.onsubmit = async (e) => {
    e.preventDefault();
    clear();
    const current = revision;
    report.textContent = t("处理中…", "Working…");
    try {
      const result = await run();
      if (current !== revision) return;
      report.textContent = "";
      out.value = result.text ?? result;
      blob = result.blob;
      if (result.preview) byId("rendered").append(result.preview);
      copy.disabled = !!blob;
      save.disabled = false;
      if (
        [
          "compose-k8s",
          "json-go",
          "nginx-format",
          "promql",
          "image-kb",
        ].includes(key)
      )
        window.offerResult?.(blob || out.value, "compressed.jpg");
      if (key !== "mermaid") window.trackToolEvent?.("tool-convert");
    } catch (error) {
      if (current === revision)
        report.textContent =
          t("请检查输入 · ", "Check input · ") + error.message;
    }
  };
  copy.onclick = async () => {
    try {
      if (key === "wechat-md") {
        await navigator.clipboard.write([
          new ClipboardItem({
            "text/html": new Blob([out.value], { type: "text/html" }),
            "text/plain": new Blob([byId("rendered").innerText], {
              type: "text/plain",
            }),
          }),
        ]);
      } else await copyText(out.value);
      report.textContent = t("已复制", "Copied");
    } catch {
      report.textContent = t(
        "请手动选择并复制结果",
        "Select and copy the result manually",
      );
    }
  };
  save.onclick = () =>
    downloadFile(
      blob || out.value,
      key +
        "." +
        ({
          "image-kb": "jpg",
          "wechat-md": "html",
          "json-go": "go",
          "compose-k8s": "yaml",
          mermaid: "mmd",
        }[key] || "txt"),
    );
}
if (byId("bench")) mount();
else
  byId("english-search").oninput = (e) => {
    let count = 0;
    for (const card of document.querySelectorAll(".card-wrap")) {
      card.hidden = !card.textContent
        .toLowerCase()
        .includes(e.target.value.trim().toLowerCase());
      if (!card.hidden) count++;
    }
    byId("empty").hidden = !!count;
  };
