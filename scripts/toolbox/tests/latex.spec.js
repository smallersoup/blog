const { test, expect } = require("@playwright/test");
const fs = require("node:fs/promises");

async function download(page, selector) {
  const [file] = await Promise.all([page.waitForEvent("download"), page.click(selector)]);
  return fs.readFile(await file.path());
}

async function enter(page, source) {
  await page.click("#tex-clear");
  await page.keyboard.insertText(source);
}

test("LaTeX templates, keyboard completion, symbol insertion and error recovery", async ({ page }) => {
  const paths = [];
  page.on("request", req => paths.push(new URL(req.url()).pathname));
  await page.goto("./");
  expect(paths.filter(p => /math-render|latex-editor|tex-engine|vendor\/math/.test(p))).toEqual([]);
  await page.locator('[data-key="latex"]').click();
  const output = page.locator("#tex-output svg");
  await expect(output).toBeVisible({ timeout: 15000 });
  await page.click("#tex-templates-trigger");
  await page.fill("#choice-menu input", "化学 水的生成");
  await page.keyboard.press("Enter");
  await expect(output).toHaveAttribute("aria-label", /\\ce\{2H2/);
  const command = page.locator(".cm-line span").first();
  const previousColor = await command.evaluate(e => getComputedStyle(e).color);
  await page.click("#theme-toggle");
  await expect(command).not.toHaveCSS("color", previousColor);
  await expect(output).toHaveAttribute("aria-label", /\\ce\{2H2/);
  await page.click("#tex-focus");
  await expect(page.locator("#tex-workspace")).toHaveClass(/expanded/);
  await page.keyboard.press("Escape");
  await expect(page.locator("#tex-workspace")).not.toHaveClass(/expanded/);
  await page.click("#tex-clear");
  await page.keyboard.type("\\fra");
  await expect(page.locator(".cm-tooltip-autocomplete")).toBeVisible();
  await page.keyboard.press("Tab");
  await page.keyboard.insertText("{1}{2}");
  await expect(output).toHaveAttribute("aria-label", "\\frac{1}{2}");
  await page.locator("#tex-insert").getByText("∞", { exact: true }).click();
  await expect(output).toHaveAttribute("aria-label", /infty/);
  await enter(page, "\\frac{1}{");
  await expect(page.locator("#tex-bottom[data-error]")).toBeVisible();
  await expect(page.locator("#tex-svg")).toBeDisabled();
  await expect(output).toHaveCount(0);
  await page.click("#tex-locate");
  await expect(page.locator(".cm-content")).toBeFocused();
  await enter(page, "$x^2$");
  await expect(output).toHaveAttribute("aria-label", "x^2");
  await expect(page.locator("#tex-inline")).toHaveAttribute("aria-pressed", "true");
  expect(paths.filter(p => /tex-engine|latex-compile|pdf\.min/.test(p))).toEqual([]);
});

test("all subject templates and symbol snippets render as standalone safe graphics", async ({ page }) => {
  test.setTimeout(60000);
  await page.goto("latex/");
  const result = await page.evaluate(async () => {
    const { createRenderer } = await import("/tools/math-render.js");
    const { subjects, symbols } = await import("/tools/latex-library.js");
    const render = createRenderer();
    const errors = [];
    try {
      for (const group of [...subjects, ...symbols]) {
        for (const [name, source] of group.items) {
          try {
            const { svg, mathml } = await render(source, { reset: true });
            const graphic = new DOMParser().parseFromString(svg, "image/svg+xml");
            if (!graphic.querySelector("svg[viewBox] :is(path,rect,text)") || !mathml.includes("<math ")) errors.push(name);
          } catch (err) {
            errors.push(name + ": " + err.message);
          }
        }
      }
      const division = await render("a \\div b", { reset: true });
      if (!/&#xF7;|÷/i.test(division.mathml)) errors.push("division");
      const chemical = await render("\\require{mhchem}\\ce{H2 + Cl2 -> 2HCl}", { reset: true });
      if (chemical.svg.includes("\uE429")) errors.push("missing chemical arrow");
      const graphic = await render("\\text{<script>alert(1)</script>}", { reset: true });
      if (/<script\b/i.test(graphic.svg)) errors.push("unsafe markup");
      return { errors, subjects: subjects.length };
    } finally {
      render.dispose();
    }
  });
  expect(result.subjects).toBeGreaterThanOrEqual(12);
  expect(result.errors).toEqual([]);
});

test("LaTeX exports PNG, SVG, MathML, PDF and source without uploading", async ({ page, baseURL }) => {
  const remote = [];
  const siteOrigin = new URL(baseURL).origin;
  page.on("request", req => {
    const url = new URL(req.url());
    if (["http:", "https:"].includes(url.protocol) && url.origin !== siteOrigin) remote.push(req.url());
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async text => { window.lastCopy = text; } } });
  });
  await page.goto("latex/");
  const input = String.raw`\newcommand{\sq}[1]{#1^2}\sq{x} < y`;
  await enter(page, input);
  await expect(page.locator("#tex-output svg")).toHaveAttribute("aria-label", input);
  await page.click("#tex-mathml");
  expect(await page.evaluate(() => window.lastCopy)).toContain("<msup");
  await page.click("#tex-copy");
  expect(await page.evaluate(() => window.lastCopy)).toBe(input);
  expect((await download(page, "#tex-save")).toString()).toBe(input);
  const svg = (await download(page, "#tex-svg")).toString();
  expect(svg).toContain("viewBox=");
  expect(svg).not.toMatch(/<script|<image|<foreignObject|href=/i);
  const png = await download(page, "#tex-png");
  expect(png.readUInt32BE(0)).toBe(0x89504e47);
  expect(png.readUInt32BE(16)).toBeGreaterThan(100);
  expect((await download(page, "#tex-pdf")).subarray(0, 5).toString()).toBe("%PDF-");
  expect(remote).toEqual([]);
});

test("browser compiler loads on request and previews a multi-page document", async ({ page }) => {
  test.setTimeout(105000);
  await page.goto("latex/");
  const tex = String.raw`\documentclass{article}
\usepackage{amsmath}
\begin{document}
\begin{align}
x&=1\\
y&=2
\end{align}
\newpage
Second page
\end{document}`;
  await page.locator("#tex-file").setInputFiles({ name: "test.tex", mimeType: "text/plain", buffer: Buffer.from(tex) });
  await expect(page.locator("#tex-document")).toHaveAttribute("aria-pressed", "true");
  await page.click("#tex-compile");
  await page.locator("#tex-output canvas, #tex-bottom[data-error]").waitFor({ timeout: 90000 });
  expect(await page.locator("#tex-bottom").innerText()).toContain("编译成功");
  await expect(page.locator("#tex-page")).toHaveText("1 / 2");
  await page.click("#tex-next");
  await expect(page.locator("#tex-page")).toHaveText("2 / 2");
  await expect(page.locator("#tex-output canvas")).toBeVisible();
  expect((await download(page, "#tex-pdf")).subarray(0, 5).toString()).toBe("%PDF-");
  await page.click("#tex-clear");
  await expect(page.locator("#tex-pdf")).toBeDisabled();
  await expect(page.locator("#tex-output canvas")).toHaveCount(0);
});
