---
title: "二进制与十六进制对比"
description: "比较文件字节，展示十六进制视图、差异偏移和差异范围。"
type: "toolbox"
weight: 24
tool: "binary-diff"
label: "二进制与十六进制对比"
category: "compare"
engine: "binary"
---

## 怎样定位文件里改过的字节？

在左右两侧分别选择原文件和新文件，运行后跳到下一个差异。偏移量从零开始，`0x10` 对应第 17 个字节。两个文件合计最多 80 MB。如果在开头插入了内容，后续字节的位置都会改变，比较源码时更适合用[文本对比](../diff/)。
