import { base64ToBytes } from "./common.js";
const object = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const assert = (valid, field) => {
  if (!valid) throw Error(field);
};

export function jwt(text) {
  const parts = text.split(".");
  assert(parts.length === 3 && /^[\w-]*$/.test(parts[2]), "JWT");
  const [header, payload] = parts.slice(0, 2).map((part) => {
    assert(/^[\w-]+$/.test(part), "JWT");
    const data = JSON.parse(
      new TextDecoder("utf8", { fatal: true }).decode(base64ToBytes(part)),
    );
    assert(object(data), "JWT");
    return data;
  });
  const expiry =
    typeof payload.exp === "number"
      ? new Date(payload.exp * 1000).toISOString()
      : undefined;
  return JSON.stringify(
    { header, payload, expiry, signatureVerified: false },
    null,
    2,
  );
}

export function struct(text) {
  function infer(value, depth = 0) {
    assert(depth < 40, "JSON depth");
    if (Array.isArray(value)) {
      const types = new Set(value.map((item) => infer(item, depth + 1)));
      return "[]" + (types.size === 1 ? [...types][0] : "interface{}");
    }
    if (!object(value))
      return (
        { number: "float64", boolean: "bool", string: "string" }[
          typeof value
        ] || "interface{}"
      );
    const seen = new Set();
    const indent = "  ".repeat(depth);
    const fields = Object.entries(value).map(([key, val]) => {
      assert(
        key && !/[\x00-\x1f`,"\\]/.test(key) && key !== "-",
        "JSON tag: " + key,
      );
      let name = key.replace(/(?:^|[^a-zA-Z0-9]+)([a-zA-Z0-9]?)/g, (_, c) =>
        c.toUpperCase(),
      );
      if (!/^[A-Z]/.test(name)) name = "Field" + name;
      const base = name;
      for (let i = 2; seen.has(name); i++) name = base + i;
      seen.add(name);
      return (
        indent +
        "  " +
        name +
        " " +
        infer(val, depth + 1) +
        ' `json:"' +
        key +
        '"`'
      );
    });
    return "struct {\n" + fields.join("\n") + "\n" + indent + "}";
  }
  return "type Root " + infer(JSON.parse(text));
}

export async function check(text) {
  const { loadAll } = await import("./vendor/documents.mjs");
  const docs = loadAll(text);
  assert(docs.length, "YAML");
  return docs
    .map((doc, i) => {
      const requireField = (v, k) => assert(v, "#" + (i + 1) + " " + k);
      for (const [key, value] of Object.entries({
        apiVersion: doc?.apiVersion,
        kind: doc?.kind,
        "metadata.name": doc?.metadata?.name,
      })) {
        requireField(typeof value === "string" && value.trim(), key);
      }
      if (
        [
          "Pod",
          "Deployment",
          "DaemonSet",
          "StatefulSet",
          "ReplicaSet",
          "Job",
          "CronJob",
        ].includes(doc.kind)
      ) {
        const spec =
          doc.kind === "CronJob" ? doc.spec?.jobTemplate?.spec : doc.spec;
        const containers = (doc.kind === "Pod" ? spec : spec?.template?.spec)
          ?.containers;
        requireField(
          Array.isArray(containers) && containers.length,
          "containers",
        );
        const names = new Set();
        for (const c of containers) {
          requireField(
            typeof c?.name === "string" && c.name && !names.has(c.name),
            "containers[].name",
          );
          names.add(c.name);
          requireField(
            typeof c.image === "string" && c.image.trim(),
            "containers[].image",
          );
        }
      }
      return "✓ " + doc.kind + "/" + doc.metadata.name;
    })
    .join("\n");
}

export async function compose(text) {
  const { load, dump } = await import("./vendor/documents.mjs");
  const config = load(text);
  assert(
    object(config?.services) && Object.keys(config.services).length,
    "services",
  );
  for (const k of Object.keys(config))
    assert(["services", "version"].includes(k), k);
  const resources = [];
  for (const [name, service] of Object.entries(config.services)) {
    assert(
      /^[a-z](?:[a-z0-9-]*[a-z0-9])?$/.test(name) && name.length <= 63,
      name,
    );
    assert(
      typeof service?.image === "string" && service.image.trim(),
      name + ".image",
    );
    for (const k of Object.keys(service))
      assert(["image", "ports", "environment"].includes(k), name + "." + k);
    const labels = { app: name };
    const container = { name, image: service.image };
    if (service.environment !== undefined) {
      assert(object(service.environment), "environment");
      container.env = Object.entries(service.environment).map(([name, v]) => {
        assert(
          /^[a-zA-Z_]\w*$/.test(name) &&
            ["string", "boolean", "number"].includes(typeof v),
          name,
        );
        return { name, value: String(v) };
      });
    }
    assert(
      service.ports === undefined || Array.isArray(service.ports),
      "ports",
    );
    const ports = (service.ports || []).map((p, i) => {
      const m = /^(?:(\d+):)?(\d+)(?:\/tcp)?$/.exec(String(p));
      assert(
        m &&
          m.slice(1).every((n) => n === undefined || (+n > 0 && +n <= 65535)),
        "ports: " + p,
      );
      return {
        name: "tcp-" + i,
        port: Number(m[1] || m[2]),
        targetPort: Number(m[2]),
      };
    });
    assert(new Set(ports.map((p) => p.port)).size === ports.length, "ports");
    if (ports.length)
      container.ports = ports.map((p) => ({ containerPort: p.targetPort }));
    resources.push({
      apiVersion: "apps/v1",
      kind: "Deployment",
      metadata: { name },
      spec: {
        selector: { matchLabels: labels },
        template: { metadata: { labels }, spec: { containers: [container] } },
      },
    });
    if (ports.length)
      resources.push({
        apiVersion: "v1",
        kind: "Service",
        metadata: { name },
        spec: { selector: labels, ports },
      });
  }
  return resources.map((doc) => dump(doc, { noRefs: true })).join("---\n");
}

// Preserve quoted text, comments, escaped delimiters and Nginx variable references.
export function format(text, prom) {
  const lines = [],
    stack = [];
  let line = "";
  function flush() {
    if (line.trim()) lines.push("  ".repeat(stack.length) + line.trim());
    line = "";
  }
  const tokens =
    text.match(
      /"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|`[^`]*`|\\[\s\S]|#[^\n]*|\$\{\w+\}|\s+|./gu,
    ) || [];
  for (const t of tokens) {
    if (t.startsWith("#")) {
      line += t;
      flush();
      continue;
    }
    if (/^\s/.test(t)) {
      if (line) line += " ";
      continue;
    }
    assert(!/^["'`]$/.test(t), t);
    if (t === "{" || (prom && t === "(")) {
      line += t;
      flush();
      stack.push(t === "{" ? "}" : ")");
      assert(stack.length <= 80, t);
    } else if (t === "}" || (prom && t === ")")) {
      flush();
      assert(stack.pop() === t, t);
      line = t;
      if (!prom) flush();
    } else {
      line += t;
      if (t === (prom ? "," : ";")) flush();
    }
  }
  assert(!stack.length, stack.join(" "));
  flush();
  return lines.join("\n");
}

export function curl(text, lang) {
  const args = [];
  let quote = "",
    word = "",
    started = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "\\" && quote !== "'") {
      assert(i + 1 < text.length, "\\");
      if (text[++i] !== "\n") word += text[i];
    } else if (quote) {
      if (ch === quote) quote = "";
      else word += ch;
    } else if (ch === "'" || ch === '"') {
      quote = ch;
      started = true;
    } else if (/\s/.test(ch)) {
      if (started || word) args.push(word);
      word = "";
      started = false;
    } else word += ch;
  }
  if (started || word) args.push(word);
  assert(!quote && args.shift() === "curl", "curl");
  let url, method, body;
  const headers = [];
  while (args.length) {
    const k = args.shift();
    if (/^https?:\/\//i.test(k) && !url) {
      url = new URL(k).href;
      continue;
    }
    assert(args.length, k);
    const v = args.shift();
    if (["-X", "--request"].includes(k)) {
      assert(/^[a-z]+$/i.test(v), k);
      method = v;
    } else if (["-H", "--header"].includes(k)) {
      const match = /^([\w-]+):\s*(.*)$/.exec(v);
      assert(match, k);
      headers.push(match.slice(1));
    } else if (
      ["-d", "--data", "--data-raw"].includes(k) &&
      body === undefined
    ) {
      assert(k === "--data-raw" || !v.startsWith("@"), k);
      body = v;
    } else throw Error(k);
  }
  assert(url, "URL");
  method ??= body === undefined ? "GET" : "POST";
  if (
    body !== undefined &&
    !headers.some(([k]) => k.toLowerCase() === "content-type")
  )
    headers.push(["Content-Type", "application/x-www-form-urlencoded"]);
  const q = JSON.stringify;
  if (lang === "Python")
    return (
      "import requests\n\nresponse = requests.request(" +
      q(method) +
      ", " +
      q(url) +
      ", headers=" +
      q(Object.fromEntries(headers)) +
      (body !== undefined ? ", data=" + q(body) + '.encode("utf-8")' : "") +
      ", timeout=30)\nprint(response.text)"
    );
  if (lang === "Go")
    return (
      'package main\nimport ("net/http"; "fmt"; "strings")\nfunc main() {\n  req, err := http.NewRequest(' +
      q(method) +
      ", " +
      q(url) +
      ", strings.NewReader(" +
      q(body || "") +
      "))\n  if err != nil { panic(err) }\n" +
      headers
        .map(([k, v]) => "  req.Header.Add(" + q(k) + ", " + q(v) + ")\n")
        .join("") +
      "  res, err := http.DefaultClient.Do(req)\n  if err != nil { panic(err) }\n  defer res.Body.Close()\n  fmt.Println(res.Status)\n}"
    );
  return (
    "import java.net.URI;\nimport java.net.http.*;\nclass Main {\n  public static void main(String[] args) throws Exception {\n    var req = HttpRequest.newBuilder(URI.create(" +
    q(url) +
    "))\n" +
    headers
      .map(([k, v]) => "      .header(" + q(k) + ", " + q(v) + ")\n")
      .join("") +
    "      .method(" +
    q(method) +
    ", HttpRequest.BodyPublishers." +
    (body === undefined ? "noBody()" : "ofString(" + q(body) + ")") +
    ").build();\n    System.out.println(HttpClient.newHttpClient().send(req, HttpResponse.BodyHandlers.ofString()).body());\n  }\n}"
  );
}
