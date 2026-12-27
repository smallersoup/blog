---
title: "CSV、TSV 与 JSON 互转"
description: "粘贴或读取表格文本，转换 CSV、TSV 和 JSON。"
type: "toolbox"
weight: 45
tool: "csv"
label: "CSV、TSV 与 JSON 互转"
category: "data"
engine: "utility"
---

## 字段里有逗号，怎样避免错列？

第一行填 `name,city`，下一行填 `"Lee, Sam",上海`。选「表格 → JSON」后，姓名中的逗号仍属于同一个字段。直接从表格软件复制多列时，若列间是制表符，选择 TSV 再转换。
