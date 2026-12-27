---
title: "PromQL 格式化"
description: "按括号、标签及参数分行缩进 Prometheus 查询。仅排版，不检查指标或查询语义。"
type: "toolbox"
weight: 208
tool: "promql"
label: "PromQL 格式化"
category: "dev"
engine: "workbench"
---

## 如何看清多层聚合？

填入示例，观察外层 sum 和内层 rate 的缩进。范围选择器仍跟随对应指标。执行前请在 Prometheus 中检查表达式。

## 数据在哪里处理？

计算在当前浏览器完成。输入不会写入本地历史，刷新前请保存结果。
