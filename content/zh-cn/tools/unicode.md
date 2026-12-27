---
title: "Unicode 与 ASCII 转义"
description: "在文本与 Unicode、JavaScript 或旧式 Escape 转义之间互转。"
type: "toolbox"
weight: 33
tool: "unicode"
label: "Unicode 与 ASCII 转义"
category: "encoding"
engine: "utility"
---

## 表情符号为什么有两种转义写法？

输入 😀，按 Unicode 码点编码得到 `\u{1f600}`。用 JavaScript 的 UTF-16 转义时，同一表情会写成一对代理项。解码时先看原文使用的是反斜线还是 `%u`，再选择对应格式。
