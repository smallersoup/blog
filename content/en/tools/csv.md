---
title: "CSV and TSV to JSON converter"
description: "Convert CSV or tab-separated rows to JSON and turn JSON arrays back into tables."
type: "toolbox"
weight: 45
tool: "csv"
label: "CSV, TSV and JSON"
category: "data"
engine: "utility"
---

## How do I keep a comma inside one cell?

Use `name,city` as the header and `"Lee, Sam",Paris` as the next row. Choose Table → JSON and select CSV. The quotes keep the comma inside the name. For cells pasted from a spreadsheet, try the tab delimiter.
