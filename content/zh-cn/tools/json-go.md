---
title: "JSON 转 Go Struct"
description: "根据 JSON 样本生成 Go 结构体和字段标签，混合类型数组使用 interface{}，请复核可选字段。"
type: "toolbox"
weight: 204
tool: "json-go"
label: "JSON 转 Go Struct"
category: "dev"
engine: "workbench"
---

## 如何处理空数组和空值？

空数组无法推断元素类型，生成的字段会使用 []interface{}。建议换成包含真实字段的脱敏样本，手动核对整数精度和指针类型。

## 数据在哪里处理？

计算在当前浏览器完成。输入不会写入本地历史，刷新前请保存结果。
