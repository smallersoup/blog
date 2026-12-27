---
title: "Markdown 编辑与预览"
seoTitle: "在线 Markdown 编辑器与预览｜支持 LaTeX 公式和 HTML 导出"
description: "在浏览器本地编辑 Markdown，预览标题、表格和 LaTeX 公式，导出含 SVG 公式的 HTML。"
type: "toolbox"
weight: 50
tool: "markdown"
label: "Markdown 编辑与预览"
category: "data"
engine: "utility"
---

## 如何在 Markdown 里写 LaTeX 公式？

把 `$E=mc^2$` 或 `\(E=mc^2\)` 写在一句话中，用于行内公式。需要公式单独居中时，使用 `$$...$$` 或 `\[...\]`。将下面的例子粘贴到输入框，点击「运行」查看预览。

```markdown
速度为 $v(t)$，从 0 到 T 秒的位移为

$$
s=\int_0^T v(t)\,\mathrm{d}t
$$
```

反引号和代码块里的公式会保留原文。写价格时可以用 `\$` 表示美元符号。导出的 HTML 直接嵌入 SVG 公式，阅读时无需再加载公式库。要查找学科模板或单独导出公式图片，可打开 [LaTeX 公式编辑器](../latex/)。

## 如何检查 Markdown 标题和列表？

首行输入 `# 会议记录`，空一行后输入 `- 确认发布时间`。查看预览和对应 HTML，确认标题、列表能正确识别。井号和短横线后都要留空格。要运行自己写的脚本，可用[网页预览](../web-preview/)。
