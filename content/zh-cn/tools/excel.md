---
title: "Excel 与 JSON 互转"
seoTitle: "Excel 转 JSON 与 JSON 转 XLSX 在线工具"
description: "读取 Excel 文件的第一个工作表并导出 JSON，或将对象数组、二维数组转换为可下载的 XLSX 表格。"
card: "读取本地 XLSX 第一个工作表或从 JSON 生成 XLSX 下载。"
type: "toolbox"
weight: 46
tool: "excel"
label: "Excel 与 JSON 互转"
category: "data"
engine: "spreadsheet"
---

## 如何把 JSON 转为带表头的 Excel？

输入 `[{"城市":"杭州","数量":2},{"城市":"深圳","数量":3}]`，下载的 XLSX 会用「城市」和「数量」做表头。如果已经有表头，也可直接输入二维数组 `[["城市","数量"],["杭州",2],["深圳",3]]`。

## Excel 转 JSON 会读取哪些数据？

选择大小在 10 MB 以内的 XLSX 文件，工具会读取第一个工作表。需要转换其他工作表时，可以先把它移到首位再保存。处理逗号或制表符分隔的文本可用 [CSV 与 JSON 互转](../csv/)。
