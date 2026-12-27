---
title: "文本 Base64 编码与解码"
seoTitle: "在线 Base64 编码与解码｜支持中文和 Base64URL"
description: "把 UTF-8 文本转为标准 Base64 或 Base64URL，解码还原中文，比较两种编码的字符和填充差异。"
card: "UTF-8 文本和标准 Base64、Base64URL 互转。"
type: "toolbox"
weight: 32
tool: "base64"
label: "文本 Base64 编码与解码"
category: "encoding"
engine: "utility"
---

## 中文怎么转成 Base64？

输入 `你好`，选择「编码」和「标准 Base64」，点击「运行」即可得到 `5L2g5aW9`。要还原文字，把这串字符粘贴回输入框，切换到「解码」再运行一次。

## 什么时候选 Base64URL？

要把结果放进网址参数时，可以选 Base64URL。它把标准编码里的 `+` 和 `/` 换成 `-` 和 `_`，并去掉末尾的 `=`。如果手头是图片文件，可以直接用[图片与 Base64 互转](../image-base64/)生成 Data URL。
