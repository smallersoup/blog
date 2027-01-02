---
title: "LaTeX editor and PDF compiler"
description: "Preview math and chemistry, copy MathML, export SVG or PNG and compile a LaTeX document to PDF."
type: "toolbox"
weight: 51
tool: "latex"
label: "LaTeX editor"
category: "document"
engine: "latex"
---

## How do I preview an equation?

Enter `\frac{a}{b}` in Formula mode. Switch between Display and Inline to compare sizes. Press Tab to complete commands or choose a template to replace the source. Use [Markdown preview](../markdown/) for prose with several equations.

## What does Document mode support?

Start with Example, then select Compile PDF. The first run downloads about 12.5 MB of engine files and packages. The local compiler takes a single source file and includes AMS, physics, mhchem, siunitx and TikZ. Declare packages in full documents. External images, Chinese fonts and arbitrary extra packages are unavailable.
