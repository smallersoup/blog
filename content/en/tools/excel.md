---
title: "Excel and JSON converter"
description: "Read the first worksheet of an XLSX file as JSON or create a spreadsheet from JSON rows."
type: "toolbox"
weight: 46
tool: "excel"
label: "Excel and JSON"
category: "data"
engine: "spreadsheet"
---

## How do I create column headings?

Enter `[{"city":"Paris","count":2},{"city":"Rome","count":3}]` and download the XLSX file. The keys become column headings. You can also supply a header row in a nested array such as `[["city","count"],["Paris",2]]`.

## How do I import a different worksheet?

Move it to the first tab and save a copy of the workbook. Open the copy here. The XLSX size limit is 10 MB. For plain text tables use the [CSV converter](../csv/).
