---
title: "Hex 与 UTF-8 转换"
description: "将 UTF-8 文本转换为十六进制字节，或解码 Hex 输入。"
type: "toolbox"
weight: 34
tool: "hex"
label: "Hex 与 UTF-8 转换"
category: "encoding"
engine: "utility"
---

## 为什么一个汉字会产生多组十六进制数？

输入 `A中`，按 UTF-8 编码后是 `41 e4 b8 ad`。字母 A 占一个字节，「中」占三个。解码时请保留完整的字节对，只有单个十六进制数字时需要先核对原始数据。
