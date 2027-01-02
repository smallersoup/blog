---
title: "XML formatter and JSON converter"
description: "Validate and format XML or convert between an XML tree and JSON."
type: "toolbox"
weight: 43
tool: "xml"
label: "XML formatter"
category: "data"
engine: "utility"
---

## How do I fix an XML parse error?

Try `<book id="1"><name>Go</name></book>`. Check that tag names match exactly, attribute values are quoted and there is one root element. Remove any DOCTYPE declaration before processing.

## Can I convert the JSON result back to XML?

Keep the tree produced by XML → JSON, including its `name`, `attributes` and `children` fields. Select JSON → XML and run the conversion with that tree.
