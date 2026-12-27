const { test, expect } = require("@playwright/test");
const fs = require("node:fs/promises");

async function convert(page, source) {
  await page.fill("#utility-input", source);
  await page.click("#utility button.primary");
  await expect(page.locator("#utility-save")).toBeEnabled({ timeout: 15000 });
}

test("Markdown renders inline and display math, with offline SVG in exported HTML", async ({ page }) => {
  await page.goto("markdown/");
  await convert(page, String.raw`行内 $E=mc^2$ 与 \(x_1 < y_2\)。
$$
\begin{aligned}
  f(x) &= x^2 \\
  f'(x) &= 2x
\end{aligned}
$$
\[\ce{2H2 + O2 -> 2H2O}\]`);
  const frame = page.frameLocator(".preview-frame");
  const formulas = frame.locator('[role="math"]');
  await expect(formulas).toHaveCount(4);
  await expect(formulas.nth(0)).toHaveCSS("display", "inline");
  await expect(formulas.nth(1)).toHaveAttribute("aria-label", "x_1 < y_2");
  await expect(formulas.nth(2)).toHaveCSS("display", "block");
  await expect(formulas.nth(3)).toHaveCSS("display", "block");
  await expect(frame.locator('[role="math"] > svg')).toHaveCount(4);
  const result = await page.inputValue("#utility-output");
  expect(result).not.toContain("<script");
  await page.click("#theme-toggle");
  await expect(frame.locator('[role="math"] > svg')).toHaveCount(4);
  const [file] = await Promise.all([page.waitForEvent("download"), page.click("#utility-save")]);
  expect(await fs.readFile(await file.path(), "utf8")).toBe(result);
});

test("Markdown leaves prices and code untouched without loading the math engine", async ({ page }) => {
  const requests = [];
  page.on("request", req => requests.push(new URL(req.url()).pathname));
  await page.goto("markdown/");
  await convert(page, [
    "费用 $5 至 $10，转义 \\$20",
    "",
    "行内代码 `$x$`",
    "",
    "```tex",
    "$$y^2$$",
    "```",
  ].join("\n"));
  const frame = page.frameLocator(".preview-frame");
  await expect(frame.locator("body")).toContainText("费用 $5 至 $10，转义 $20");
  await expect(frame.locator("code")).toHaveText(["$x$", "$$y^2$$"]);
  expect(requests.filter(p => p.endsWith("/math-render.js") || p.includes("/vendor/math/"))).toEqual([]);
});

test("Markdown keeps invalid math as text and reports its position", async ({ page }) => {
  await page.goto("markdown/");
  await convert(page, String.raw`$a^2$ 和 $\frac{1}{$`);
  await expect(page.locator("#utility-status")).toContainText("第 2 处公式");
  const frame = page.frameLocator(".preview-frame");
  await expect(frame.locator('[role="math"] > svg')).toHaveCount(1);
  await expect(frame.locator("body")).toContainText(String.raw`$\frac{1}{$`);
});

test("Markdown shares macros only within one document and keeps preview scripts disabled", async ({ page }) => {
  await page.goto("markdown/");
  await convert(page, String.raw`$\newcommand{\demo}[1]{#1^2}\demo{x}$

$$\demo{y}$$

<script>document.body.dataset.executed = "yes";</script>`);
  const frame = page.frameLocator(".preview-frame");
  await expect(frame.locator('[role="math"] > svg')).toHaveCount(2);
  await expect(page.locator(".preview-frame")).toHaveAttribute("sandbox", "");
  await expect(frame.locator("body")).not.toHaveAttribute("data-executed", "yes");
  await convert(page, String.raw`$\demo{z}$`);
  await expect(page.locator("#utility-status")).toContainText("第 1 处公式");
  await expect(frame.locator("body")).toContainText(String.raw`$\demo{z}$`);
});
