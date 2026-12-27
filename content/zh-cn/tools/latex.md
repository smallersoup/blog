---
title: "LaTeX 公式编辑器"
seoTitle: "在线 LaTeX 公式编辑器｜实时预览、图片导出与 PDF 编译"
description: "实时预览数学、物理和化学公式，复制 MathML，导出 SVG、PNG 或 PDF。支持在浏览器内编译 LaTeX 文档。"
type: "toolbox"
weight: 51
tool: "latex"
label: "LaTeX 公式编辑器"
category: "document"
engine: "latex"
card: "输入公式、查找学科模板，实时预览并导出图片或 PDF。"
tag: "LaTeX · MathML · SVG"
---

## 怎样写公式？

选一个学科模板开始，或直接输入 `\frac{a}{b}`。输入反斜杠和命令开头会出现补全列表，用方向键选择，按 Tab 确认。点击符号可在光标处插入代码。选模板会替换编辑区，可用 Ctrl + Z 或 ⌘ + Z 撤销。

默认使用行间排版，切换到行内可查看放进段落时的分式和上下标大小。也可以粘贴带 `$...$`、`$$...$$`、`\(...\)` 或 `\[...\]` 的单个公式。需要混排多段文字和公式时，打开 [Markdown 编辑与预览](../markdown/)。

## 哪些命令可以实时预览？

实时预览采用 MathJax 4，包含 AMS、mathtools、physics、mhchem 等扩展。用 `\begin{aligned} ... \end{aligned}` 对齐多行公式，用 `\ce{2H2 + O2 -> 2H2O}` 编写化学反应。可以在当前公式前定义命令，例如 `\newcommand{\sq}[1]{#1^2}\sq{x}`。

默认的 `\div` 表示除号，散度请用 `\divergence`。显式写 `\require{physics}` 后，`\div` 将按物理宏包的规则解释。实时预览只接受已内置的扩展。

## 怎样选择导出方式？

SVG 适合排版和放大，PNG 适合插入聊天或幻灯片。实时预览中的 PDF 用于保存单个公式。需要处理整份英文文档时，切换至「文档编译」，粘贴完整的 LaTeX 源码或打开 .tex 文件后点「编译 PDF」。公式与文件只在浏览器中处理，离开前请保存源码。

## 文档编译支持哪些宏包？

文档编译采用 SwiftLaTeX 的 pdfLaTeX 引擎，首次使用会从本站加载约 12.5 MB 的引擎和宏包。支持 AMS、physics、mhchem、siunitx 和 TikZ 等，可用「示例文档」试编译。使用完整文档时请自行写入 `\usepackage`。当前支持单个源文件，不含中文字体、外部图片或任意第三方宏包。需要在公式内写中文时，可以在「公式预览」里使用 `\text{速度}`。

[内置宏包清单](/tools/tex-engine/PACKAGES.txt) · [SwiftLaTeX 许可与源码](/tools/tex-engine/NOTICE.txt)
