const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const { test, expect } = require("@playwright/test");
const { unzipSync } = require("fflate");

test("catalog search and mobile layout", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("./");
  const cards = page.locator(".tool-card");
  await expect(page.locator("#catalog-title small")).toHaveText(String(await cards.count()));
  const slugs = await cards.evaluateAll((nodes) => nodes.map((node) => node.dataset.key));
  const special = [
    "jwt", "chmod", "cron-builder", "json-go", "k8s-check", "compose-k8s", "nginx-format", "promql", "curl-code", "mermaid", "wechat-md", "image-kb",
    "compress",
    "convert",
    "resize",
    "crop",
    "image-base64",
    "image-color",
    "qr-read",
    "diff",
    "merge",
    "folder-diff",
    "binary-diff",
    "image-diff",
    "excel",
    "web-preview",
    "latex",
    "magic",
    "watermark",
    "image-info",
    "collage",
    "favicon",
    "image-grid",
    "rename",
    "image-pdf",
    "pdf-edit",
    "pdf-merge",
    "pdf-split",
  ];
  assert.deepEqual(slugs.sort(), [...Object.keys(fixtures), ...special].sort());
  await expect(page.locator("#tool-list input[type=search]")).toHaveCount(0);
  await page.locator("#find-tool").click();
  await page.locator("#choice-menu input").fill("base64");
  await expect(page.locator("#choice-list [role=option]")).toHaveCount(2);
  await page.keyboard.press("Escape");
  await expect(page.locator("#choice-menu")).toBeHidden();
  await expect(page.locator(".tool-card:visible")).toHaveCount(slugs.length);
  for (const slug of slugs) {
    await page.goto(slug + "/");
    expect(await page.evaluate(() => document.documentElement.scrollWidth), slug).toBe(360);
    await expect(page.locator("#find-tool")).toBeVisible();
    await expect(page.locator("#theme-toggle")).toBeVisible();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("toolbox.recent"))[0]), slug).toBe(slug);
  }
});

test("theme follows the blog preference and keeps tool input intact", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto("./");
  const toggle = page.locator("#theme-toggle");
  const root = page.locator("html");
  const initial = await root.getAttribute("data-default-appearance");
  const next = initial === "dark" ? "light" : "dark";
  await expect(root).toHaveCSS("color-scheme", initial);
  await expect(toggle).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  const background = await page.locator("body").evaluate(el => getComputedStyle(el).backgroundColor);
  await toggle.press("Enter");
  await expect(root).toHaveCSS("color-scheme", next);
  await expect(page.locator("body")).not.toHaveCSS("background-color", background);
  expect(await page.evaluate(() => localStorage.getItem("appearance"))).toBe(next);

  await page.goto("image-base64/");
  await expect(root).toHaveCSS("color-scheme", next);
  await page.fill("#image-base64", "AA==");
  await toggle.click();
  await expect(page.locator("#image-base64")).toHaveValue("AA==");
  await expect(root).toHaveCSS("color-scheme", initial);
  await page.goto("feedback/");
  await expect(root).toHaveCSS("color-scheme", initial);
});

test("Markdown preview changes theme without adding styles to the output", async ({ page }) => {
  await page.goto("markdown/");
  await page.fill("#utility-input", "# Hello");
  await page.click("#utility button.primary");
  const heading = page.frameLocator(".preview-frame").locator("h1");
  for (let i = 0; i < 2; i++) {
    if (i) await page.click("#theme-toggle");
    const color = await page.locator("body").evaluate(el => getComputedStyle(el).color);
    await expect(heading).toHaveCSS("color", color);
    await expect(page.locator("#utility-output")).toHaveValue(/^<h1>Hello<\/h1>\s*$/);
  }
});

test("theme still switches when browser storage is unavailable", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", { get() { throw new Error("storage blocked"); } });
  });
  await page.goto("json/");
  const toggle = page.locator("#theme-toggle");
  await expect(toggle).toBeVisible();
  const label = await toggle.getAttribute("aria-label");
  await toggle.click();
  await expect(toggle).not.toHaveAttribute("aria-label", label);
  await page.click("#find-tool");
  await expect(page.locator("#choice-menu")).toBeVisible();
});

test("keyboard search and feedback selection", async ({ page }) => {
  await page.goto("feedback/?tool=diff");
  const guest = page.locator("#guest-feedback");
  await expect(guest).toBeVisible();
  await expect(page.locator("form[action*='github.com']")).toHaveCount(0);
  const link = async () => new URL(await guest.getAttribute("href"));
  const initial = await link();
  expect(initial.protocol).toBe("https:");
  expect(initial.hostname).toMatch(/\.feishu\.cn$/);
  expect(initial.pathname).toMatch(/^\/share\/base\/[a-z0-9]+$/i);
  expect(initial.searchParams.get("prefill_工具页面")).toBe("https://kubeinfo.cn/tools/diff/");
  expect(initial.searchParams.get("prefill_反馈类型")).toBe("现有功能改进");
  await page.click("#feedback-tool-trigger");
  const search = page.locator("#choice-menu input");
  await search.fill("Excel");
  await search.press("Enter");
  await expect(page.locator("#feedback-tool")).toHaveValue("excel");
  expect((await link()).searchParams.get("prefill_相关工具")).toMatch(/Excel/);
  expect((await link()).searchParams.get("prefill_工具页面")).toBe("https://kubeinfo.cn/tools/excel/");
  await page.keyboard.press("/");
  await search.fill("base64");
  await search.press("Enter");
  await expect(page).toHaveURL(/\/tools\/base64\/$/);
  await page.fill("#utility-input", "你好");
  await page.keyboard.press("Control+Enter");
  await expect(page.locator("#utility-output")).toHaveValue("5L2g5aW9");
});

const fixtures = {
  "date-calc": ["2025-12-31", /相差 2 天/, /Days apart: 2/],
  fraction: ["1/3 + 1/6", /^1\/2$/],
  rmb: ["1001.05", /^壹仟零壹元零伍分$/],
  coin: [null, /正面 \d 次/, /Heads: \d · Tails: \d/],
  picker: ["选我\n选我", /^选我$/],
  paper: [null, /2480 × 3508/],
  cron: ["0 9 * * 1-5", /09:00:00/],
  barcode: ["BOX-2026", /BOX-2026/],
  "http-status": ["404", /404 Not Found/],
  ascii: ["65", /65\t41\t01000001\tA/],
  table: ["列1\t列2\na\tb", /\| a \| b \|/],
  subtitle: ["1\n00:00:01,000 --> 00:00:02,000\n示例", /WEBVTT\n\n00:00:01\.000/],
  placeholder: ["示例", /1200 × 400/],
  "url-encode": ["中国 +", /%E4%B8%AD%E5%9B%BD%20%2B/],
  base64: ["你好", /^5L2g5aW9$/],
  unicode: ["😀", /\\u\{1f600\}/],
  hex: ["A中", /41 e4 b8 ad/],
  "html-entities": ["<b>", /&lt;b&gt;/],
  "html-bbcode": ["<strong>粗体</strong>", /\[b\]粗体\[\/b\]/],
  uuid: [null, /[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/],
  morse: ["SOS", /\.\.\. --- \.\.\./],
  punycode: ["例子.中国", /xn--/],
  radix: ["-255", /^-ff$/],
  json: ['{"a":2}', /\n  "a": 2/],
  "json-query": ['{"a":["中","a"]}', /a=%E4%B8%AD&a=a/],
  xml: ["<root><name>中</name></root>", /\n  <name>/],
  yaml: ["field: true", /"field": true/],
  csv: ['a,b\n"1,2",x\n', /"a": "1,2"/],
  "json-types": ['{"a":2}', /"a": number/],
  "code-format": ["var a={n:2};", /var a =/],
  sql: ["select id from example where id=1", /SELECT/],
  markdown: ["# Hello", /<h1>Hello<\/h1>/],
  regex: ["abc xyz", /"match": "abc"/],
  "text-count": ["你好abc", /汉字 2/, /Han characters: 2/],
  "text-clean": ["a\na\nb", /^a\nb$/],
  case: ["abc", /^ABC$/],
  chinese: ["你好", /nǐ hǎo/],
  timestamp: ["0", /1970-01-01T00:00:00.000Z/],
  qrcode: ["https://example.com 中文", /example/],
  color: ["#abc", /#aabbcc/],
  robots: ["Disallow: /private/", /User-agent: \*\nDisallow: \/private\//],
  "html-inspect": ['<title>中文</title><img src="https://example.invalid/x">', /"title": "中文"/],
  "keyword-density": ["中文 中文 站点", /中文\t出现 2 次/, /中文\tOccurrences: 2/],
  "user-agent": ["Mozilla Windows Chrome/99.1", /Chrome 99.1/],
  subnet: ["192.168.1.4/24", /192\.168\.1\.0\/24/],
  password: [null, /.{20}\n.{20}/],
  hash: ["abc", /^ba7816bf/],
  calculator: ["-2^2 + (8 / 2)", /^0$/],
};

// Reuse inputs, including non-English data, across both interfaces.
for (const [slug, [input, zh, en = zh]] of Object.entries(fixtures)) {
  for (const [catalog, expected] of [["/tools/", zh], ["/en/tools/", en]]) {
    test(catalog + slug, async ({ page }) => {
      await page.goto(catalog + slug + "/");
      if (input !== null) await page.fill("#utility-input", input);
      if (slug === "keyword-density") await page.fill("#option-term", "中文");
      if (slug === "code-format") {
        await page.click("#option-language-trigger");
        await page.getByRole("option", { name: "JavaScript" }).click();
      }
      await page.click("#utility button.primary");
      await expect(page.locator("#utility-output")).toHaveValue(expected);
      await expect(page.locator("#utility-status")).not.toHaveAttribute("data-error");
    });
  }
}

test("invalid XML clears previous results without rejecting valid parsererror elements", async ({
  page,
}) => {
  await page.goto("xml/");
  for (const mode of ["format", "encode"]) {
    await page.selectOption("#option-action", mode);
    await page.fill("#utility-input", "<root><parsererror/></root>");
    await page.click("#utility button.primary");
    await expect(page.locator("#utility-output")).toHaveValue(/parsererror/);
    for (const input of ["<root>", "<a></b>", "<a/><b/>", "hello"]) {
      await page.fill("#utility-input", input);
      await page.click("#utility button.primary");
      await expect(page.locator("#utility-status[data-error]")).toBeVisible();
      await expect(page.locator("#utility-output")).toHaveValue("");
    }
  }
});

test("text file size boundary", async ({ page }) => {
  await page.goto("text-count/");
  await page
    .locator("#utility-file")
    .setInputFiles({ name: "large.txt", mimeType: "text/plain", buffer: Buffer.alloc(5000001, 65) });
  await expect(page.locator("#utility-status[data-error]")).toContainText("5 MB");
});

async function samplePng(page) {
  return Buffer.from(
    await page.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = 80;
      c.height = 48;
      const canvas = c.getContext("2d");
      canvas.fillStyle = "#1C5335";
      canvas.fillRect(0, 0, 80, 48);
      return c.toDataURL("image/png").split(",")[1];
    }),
    "base64",
  );
}
test("image Base64 prefix option fits on one line on mobile and desktop", async ({ page }) => {
  await page.goto("image-base64/");
  const checkbox = page.locator("#bare-base64");
  await expect(checkbox).toBeVisible();
  for (const width of [360, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const layout = await checkbox.evaluate((input) => {
      const label = input.closest("label");
      return {
        checkboxWidth: input.offsetWidth,
        checkboxHeight: input.offsetHeight,
        labelHeight: label.offsetHeight,
        lineHeight: parseFloat(getComputedStyle(label).lineHeight),
      };
    });
    expect(layout.checkboxWidth).toBeLessThanOrEqual(layout.checkboxHeight + 2);
    expect(layout.labelHeight).toBeLessThanOrEqual(Math.ceil(layout.lineHeight));
  }
});

test("image encoding, clipboard and picking colors", async ({ page }) => {
  await page.goto("./");
  const png = await samplePng(page);

  async function paste() {
    await page.evaluate((base64) => {
      const files = new DataTransfer();
      files.items.add(
        new File([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], "paste.png", {
          type: "image/png",
        }),
      );
      document.dispatchEvent(
        Object.defineProperty(new Event("paste", { bubbles: true, cancelable: true }), "clipboardData", {
          value: files,
        }),
      );
    }, png.toString("base64"));
  }
  await page.goto("compress/");
  await paste();
  await page.locator("#original").waitFor({ state: "visible" });
  await page.locator("#process-image").click();
  await page.locator("#result").waitFor({ state: "visible" });
  await page.goto("image-base64/");
  await paste();
  await page.locator("#save-image").waitFor({ state: "visible" });
  assert.equal(
    await page.locator("#image-base64").inputValue(),
    "data:image/png;base64," + png.toString("base64"),
  );
  await page.locator("#bare-base64").check();
  assert.equal(await page.locator("#image-base64").inputValue(), png.toString("base64"));
  await page.locator("#image-base64").fill(png.toString("base64"));
  await page.locator("#decode-image").click();
  await page.locator("#save-image").waitFor({ state: "visible" });
  const d1 = await Promise.all([page.waitForEvent("download"), page.locator("#save-image").click()]);
  assert.deepEqual(await fs.readFile(await d1[0].path()), png);
  await page.goto("image-color/");
  await paste();
  await page.locator("#codec-preview").click();
  assert.match(await page.locator("#image-color").textContent(), /#1c5335/);
});
test("compare and merge text", async ({ page }) => {
  await page.goto("diff/");
  await page.locator("#compare-left").fill("first\nold word\nlast\n");
  await page.locator("#file-right").setInputFiles({
    name: "当前.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("first\nnew word\nlast\n"),
  });
  await page.waitForFunction(() => document.getElementById("name-right").textContent.includes("当前"));
  await page.locator("#compare-run").click();
  await page.locator("#compare-result").waitFor({ state: "visible" });
  assert.match(await page.locator(".diff-code mark").first().textContent(), /old/);
  await page.getByRole("button", { name: "采用右侧", exact: true }).click();
  assert.equal(await page.locator("#merged-content").inputValue(), "first\nnew word\nlast\n");
  await page.locator("#compare-view").selectOption("unified");
  await page.locator("#compare-next").click();
  assert.equal(await page.locator("#compare-counter").textContent(), "1 / 1");
  const [patch] = await Promise.all([
    page.waitForEvent("download"),
    page.locator("#compare-patch").click(),
  ]);
  assert.match(await fs.readFile(await patch.path(), "utf8"), /-old word\n\+new word/);
  await page.goto("merge/");
  for (const [side, value] of Object.entries({
    base: "a\nb\nc\n",
    left: "A\nb\nL\n",
    right: "a\nB\nR\n",
  }))
    await page.locator("#compare-" + side).fill(value);
  await page.locator("#compare-run").click();
  await page.locator("#compare-result").waitFor({ state: "visible" });
  assert.match(await page.locator("#merged-content").inputValue(), /^A\nB\n<<<<<<</);
  await page.getByRole("button", { name: "采用右侧", exact: true }).click();
  assert.equal(await page.locator("#merged-content").inputValue(), "A\nB\nR\n");
});
test("compare folders and download merged archive", async ({ page, browserName }) => {
  const temp = test.info().outputPath("folders");
  await fs.mkdir(temp, { recursive: true });
  for (const side of ["left", "right"]) {
    await fs.mkdir(temp + "/" + side);
    await fs.writeFile(temp + "/" + side + "/same.txt", "same");
    await fs.writeFile(temp + "/" + side + "/change.txt", side);
    await fs.writeFile(temp + "/" + side + "/" + side + ".txt", side);
  }
  await page.goto("folder-diff/");
  for (const side of ["left", "right"]) {
    const input = page.locator("#side-" + side);
    await expect(input).toBeVisible();
    // On Linux WebKit, directory selection can fire before Playwright installs
    // its own input listener. Observe the native events before starting the upload.
    if (browserName === "webkit") {
      await input.evaluate(el => {
        el.uploadEvents = [];
        for (const type of ["input", "change"]) {
          el.addEventListener(type, e => {
            if (e.isTrusted) el.uploadEvents.push(e.type);
          }, { once: true });
        }
      });
    }
    try {
      await input.setInputFiles(temp + "/" + side, { timeout: browserName === "webkit" ? 8000 : 15000 });
    } catch (error) {
      if (browserName !== "webkit" || error.name !== "TimeoutError") throw error;
      expect(await input.evaluate(el => el.uploadEvents)).toEqual(["input", "change"]);
      test.info().annotations.push({ type: "WebKit", description: side + " directory events preceded upload acknowledgement" });
    }
    const paths = ["same.txt", "change.txt", side + ".txt"].map(name => side + "/" + name).sort();
    await expect.poll(() => input.evaluate(el =>
      Array.from(el.files, file => file.webkitRelativePath).sort()
    )).toEqual(paths);
  }
  await page.locator("#files-run").click();
  await page.locator("#file-results").waitFor({ state: "visible" });
  assert.equal(await page.locator("#folder-table tbody tr").count(), 3);
  await page.getByRole("button", { name: "查看差异" }).click();
  await page.locator("#folder-detail pre").waitFor();
  assert.match(await page.locator("#folder-detail pre").textContent(), /right/);
  const [archive] = await Promise.all([
    page.waitForEvent("download"),
    page.locator("#folder-zip").click(),
  ]);

  const mergedEntries = unzipSync(new Uint8Array(await fs.readFile(await archive.path())));
  assert.equal(Buffer.from(mergedEntries["change.txt"]).toString(), "left");
  assert.ok(mergedEntries["left.txt"] && mergedEntries["right.txt"]);
});
test("binary comparison", async ({ page }) => {
  await page.goto("binary-diff/");
  await page.locator("#side-left").setInputFiles({
    name: "a.bin",
    mimeType: "application/octet-stream",
    buffer: Buffer.from([0, 1, 3]),
  });
  await page.locator("#side-right").setInputFiles({
    name: "b.bin",
    mimeType: "application/octet-stream",
    buffer: Buffer.from([0, 4, 3]),
  });
  await page.locator("#files-run").click();
  await page.locator("#file-results").waitFor({ state: "visible" });
  assert.match(await page.locator("#files-status").textContent(), /1 个不同字节/);
  await page.locator("#binary-next-diff").click();
  await page.waitForFunction(() =>
    document.getElementById("files-status").textContent.includes("0x00000001"),
  );
});
test("image comparison", async ({ page }) => {
  await page.goto("./");
  const png = await samplePng(page);
  await page.goto("image-diff/");
  await page.locator("#side-left").setInputFiles({ name: "a.png", mimeType: "image/png", buffer: png });
  await page.locator("#side-right").setInputFiles({ name: "b.png", mimeType: "image/png", buffer: png });
  await page.locator("#files-run").click();
  await page.locator("#file-results").waitFor({ state: "visible" });
  assert.match(await page.locator("#files-status").textContent(), /0 个不同像素/);
  await page.locator("#image-view").selectOption("difference");
  assert.equal(await page.locator("#image-comparison").evaluate((el) => el.width), 80);
  assert.match(await page.locator("#files-status").textContent(), /0 个不同像素/);
});
test("QR code round trip", async ({ page }) => {
  await page.goto("qrcode/");
  await page.locator("#utility-input").fill("你好 QR");
  await page.getByRole("button", { name: "运行", exact: true }).click();
  const [qr] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "下载二维码 PNG" }).click(),
  ]);
  await page.goto("qr-read/");
  await page.locator("#image-file").setInputFiles(await qr.path());
  await page.getByText("已识别二维码。").waitFor();
  assert.equal(await page.locator("#qr-text").inputValue(), "你好 QR");
});
test("CSS minification", async ({ page }) => {
  await page.goto("code-format/");
  await page.locator("#utility-input").fill("/* remove */ body { color: #ffffff; }");
  await page.locator("#option-action").selectOption("min");
  await page.locator("#option-language").selectOption("CSS");
  await page.getByRole("button", { name: "运行", exact: true }).click();
  await page.getByText("处理完成。").waitFor();
  assert.equal(await page.locator("#utility-output").inputValue(), "body{color:#fff}");
});
test("Excel round trip", async ({ page }) => {
  await page.goto("excel/");
  await page.locator("#spreadsheet-data").fill('[["中文","数字"],["值",2]]');
  const [spread] = await Promise.all([
    page.waitForEvent("download"),
    page.locator("#spreadsheet-export").click(),
  ]);
  await page.locator("#spreadsheet-file").setInputFiles(await spread.path());
  await page.getByText("已读取 2 行。").waitFor();
  assert.equal(
    await page.locator("#spreadsheet-data").inputValue(),
    JSON.stringify(
      [
        ["中文", "数字"],
        ["值", 2],
      ],
      null,
      2,
    ),
  );
});
test("HTML preview", async ({ page }) => {
  await page.goto("web-preview/");
  await page.locator("#preview-html").fill('<p id="answer"></p>');
  await page.locator("#preview-script").fill("document.getElementById('answer').textContent = 2 + 2");
  await page.getByRole("button", { name: "运行预览" }).click();
  assert.equal(await page.frameLocator("iframe").locator("#answer").textContent(), "4");
});
test("resize, crop, convert, compress, drag and drop", async ({ page }) => {
  await page.goto("./");
  const fixture = Buffer.from(
    await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 640;
      canvas.height = 320;
      const context = canvas.getContext("2d");
      const gradient = context.createLinearGradient(0, 0, 360, 160);
      gradient.addColorStop(0, "#2c7766");
      gradient.addColorStop(1, "#bcecab");
      context.fillStyle = gradient;
      context.fillRect(60, 0, 580, 320);
      return canvas.toDataURL("image/png").split(",")[1];
    }),
    "base64",
  );

  async function openTool(tool) {
    await page.goto(tool + "/");
    assert.equal(await page.locator("#process-image").isDisabled(), true);
    await page
      .locator("#image-file")
      .setInputFiles({ name: "素材 & 演示.png", mimeType: "image/png", buffer: fixture });
    await page.locator("#original").waitFor({ state: "visible" });
    assert.match(await page.locator("#original-meta").textContent(), /640 × 320 px/);
  }

  async function processImage(type, width, height, filename) {
    await page.locator("#process-image").click();
    await page.locator("#result").waitFor({ state: "visible" });
    const details = await page.locator("#result-image").evaluate(async (image) => {
      await image.decode();
      const data = await fetch(image.src).then((res) => res.blob());
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1;
      const context = canvas.getContext("2d");
      context.drawImage(image, 0, 0);
      return [
        data.type,
        image.naturalWidth,
        image.naturalHeight,
        Array.from(context.getImageData(0, 0, 1, 1).data),
      ];
    });
    assert.deepEqual(details.slice(0, 3), [type, width, height]);
    const pending = page.waitForEvent("download");
    await page.locator("#download").click();
    const saved = await pending;
    assert.equal(saved.suggestedFilename(), filename);
    assert.equal(await saved.failure(), null);
    return details[3];
  }

  await openTool("compress");
  const supportsWebP = await page.evaluate(() =>
    document.createElement("canvas").toDataURL("image/webp").startsWith("data:image/webp;"),
  );
  const type = supportsWebP ? "image/webp" : "image/jpeg";
  await expect(page.locator("#format")).toHaveValue(type);
  await processImage(type, 640, 320, "素材 & 演示-compress." + (supportsWebP ? "webp" : "jpg"));
  await page.locator("#quality").fill("50");
  assert.equal(await page.locator("#result").isHidden(), true);

  await openTool("resize");
  await page.locator("#width").fill("300");
  assert.equal(await page.locator("#height").inputValue(), "150");
  const resizedPixel = await processImage("image/png", 300, 150, "素材 & 演示-resize.png");
  assert.equal(resizedPixel[3], 0);
  await page.locator("#lock-ratio").uncheck();
  await page.locator("#height").fill("200");
  await processImage("image/png", 300, 200, "素材 & 演示-resize.png");

  await openTool("convert");
  await page.locator("#format").selectOption("image/jpeg");
  const jpegPixel = await processImage("image/jpeg", 640, 320, "素材 & 演示-convert.jpg");
  assert.deepEqual(jpegPixel, [255, 255, 255, 255]);

  await openTool("crop");
  await page.locator("#aspect").selectOption("9:16");
  assert.equal(await page.locator("#crop-y").isDisabled(), true);
  await page.locator("#crop-x").fill("100");
  assert.ok(parseFloat(await page.locator("#crop-box").evaluate((el) => el.style.left)) > 60);
  await processImage("image/png", 180, 320, "素材 & 演示-crop.png");
  const dragFile = Array.from(fixture);
  await page.locator("#drop-zone").evaluate((el, data) => {
    const transfer = new DataTransfer();
    transfer.items.add(new File([new Uint8Array(data)], "drop.png", { type: "image/png" }));
    el.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: transfer }));
  }, dragFile);
  await page
    .locator("#original-meta")
    .getByText(/drop\.png/)
    .waitFor();
  await page
    .locator("#image-file")
    .setInputFiles({ name: "坏文件.png", mimeType: "image/png", buffer: Buffer.from("bad") });
  await page.locator("#image-status[data-error]").waitFor();
  assert.equal(await page.locator("#result").isHidden(), true);
});

async function runFile(page, slug, files, text) {
  await page.goto(slug + "/");
  await page.locator("#utility-file").setInputFiles(files);
  if (text) await page.fill("#utility-input", text);
  await page.click("#utility button.primary");
  await expect(page.locator("#utility-status")).toHaveText("处理完成。");
  return page.locator("#utility-output").inputValue();
}
async function downloadResult(page) {
  const [download] = await Promise.all([page.waitForEvent("download"), page.click("#utility-save")]);
  return fs.readFile(await download.path());
}
async function pictureFixture(page) {
  await page.goto("./");
  return { name: "demo.png", mimeType: "image/png", buffer: await samplePng(page) };
}
test("watermark, picture details, collage, file signatures and archives", async ({ page }) => {
  const pic = await pictureFixture(page);
  assert.match(await runFile(page, "magic", pic), /PNG/);
  assert.match(await runFile(page, "image-info", pic), /80 × 48 px/);
  assert.match(await runFile(page, "watermark", pic, "示例"), /80 × 48 px/);
  const png = await downloadResult(page);
  assert.equal(png.readUInt32BE(16), 80);
  assert.match(await runFile(page, "collage", [pic, pic]), /80 × 96 px/);
  await runFile(page, "favicon", pic);
  const icons = unzipSync(await downloadResult(page));
  assert.equal(Object.keys(icons).length, 6);
  assert.equal(Buffer.from(icons["icon-512.png"]).readUInt32BE(16), 512);
  await runFile(page, "image-grid", pic);
  assert.equal(Object.keys(unzipSync(await downloadResult(page))).length, 9);
  await runFile(page, "rename", [pic, pic]);
  assert.deepEqual(Buffer.from(unzipSync(await downloadResult(page))["文件-002.png"]), pic.buffer);
});
test("images to PDF, merge, reorder, rotate and split", async ({ page }) => {
  const pic = await pictureFixture(page);
  assert.match(await runFile(page, "image-pdf", [pic, pic]), /2 页/);
  const doc = { name: "test.pdf", mimeType: "application/pdf", buffer: await downloadResult(page) };
  assert.equal(doc.buffer.subarray(0, 5).toString(), "%PDF-");
  assert.match(await runFile(page, "pdf-merge", [doc, doc]), /4 页/);
  const merged = { ...doc, buffer: await downloadResult(page) };
  await page.goto("pdf-edit/");
  await page.locator("#utility-file").setInputFiles(merged);
  await page.fill("#option-pages", "4,1-2");
  await page.selectOption("#option-rotation", "90");
  await page.click("#utility button.primary");
  await expect(page.locator("#utility-output")).toHaveValue(/3 页/);
  const edited = { ...doc, buffer: await downloadResult(page) };
  assert.match(await runFile(page, "pdf-split", edited), /3 个/);
  const parts = unzipSync(await downloadResult(page));
  assert.equal(Object.keys(parts).length, 3);
  assert.deepEqual(
    await page.evaluate(async (bytes) => {
      const { PDFDocument } = await import("/tools/vendor/pdf.mjs");
      const src = await PDFDocument.load(new Uint8Array(bytes));
      return [src.getPageCount(), src.getPage(0).getRotation().angle];
    }, Array.from(parts["001.pdf"])),
    [1, 90],
  );
});

test("feedback link ignores untrusted query values and clears stale prefill", async ({ page }) => {
  await page.setViewportSize({width:360,height:800});
  await page.goto("feedback/?tool=unknown&prefill_联系方式=private");
  const guest = page.locator("#guest-feedback");
  await expect(guest).toBeVisible();
  const params = async () => Object.fromEntries(new URL(await guest.getAttribute("href")).searchParams);
  expect(await params()).toEqual({ "prefill_反馈类型": "新工具建议" });
  await page.selectOption("#feedback-tool", "pdf-edit");
  await page.selectOption("#feedback-kind", "bug");
  expect((await params())["prefill_工具页面"]).toBe("https://kubeinfo.cn/tools/pdf-edit/");
  await page.selectOption("#feedback-tool", "");
  expect(await params()).toEqual({ "prefill_反馈类型": "使用问题" });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
});
