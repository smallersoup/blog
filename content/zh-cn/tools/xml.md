---
title: "XML 格式化与 JSON 互转"
seoTitle: "在线 XML 转 JSON 与 JSON 转 XML"
description: "校验和整理 XML，或在 XML 树结构与 JSON 之间互转。"
type: "toolbox"
weight: 43
tool: "xml"
label: "XML 格式化与 JSON 互转"
category: "data"
engine: "utility"
---

## 怎样查找 XML 标签错误并转成 JSON？

先用 `<book id="1"><name>Go</name></book>` 试运行。若提示解析错误，检查起止标签大小写、属性引号以及是否只有一个根元素。反向转换时使用本工具生成的 name、attributes、children 树结构，并移除 DOCTYPE 声明。
