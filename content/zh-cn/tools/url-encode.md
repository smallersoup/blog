---
title: "URL 编码与解码"
description: "转换查询参数、完整 URL 或表单数据，支持中文和空格。"
type: "toolbox"
weight: 31
tool: "url-encode"
label: "URL 编码与解码"
category: "encoding"
engine: "utility"
---

## URL 参数和完整 URL 怎么选？

搜索词 `a&b` 作为一个参数值时，选「URL 参数」会得到 `a%26b`，防止 `&` 被识别为参数分隔符。处理整条链接时选「完整 URL」，保留路径分隔符和查询参数结构。

## 为什么空格有时会变成加号？

输入 `a b+c`，选择「表单编码」会得到 `a+b%2Bc`。解码时用同一模式，空格和原文里的加号都能还原。普通 URL 参数模式会把空格编码成 `%20`。
