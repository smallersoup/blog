---
title: "JSON 与 URL 参数互转"
seoTitle: "JSON 与 URL 查询参数在线互转"
description: "解析查询参数或从 JSON 生成 URL 查询字符串。"
type: "toolbox"
weight: 42
tool: "json-query"
label: "JSON 与 URL 参数互转"
category: "data"
engine: "utility"
---

## 数组怎样写进 URL 查询参数？

将 `{"tag":["go","k8s"]}` 转为查询参数，得到 `tag=go&tag=k8s`。反向转换时同名参数会合并为数组。查询参数中的数字通常读回为字符串，使用前请核对类型。
