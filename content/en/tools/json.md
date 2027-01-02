---
title: "JSON formatter and validator"
description: "Validate, format and minify JSON, or escape and unescape JSON strings."
type: "toolbox"
weight: 41
tool: "json"
label: "JSON formatter"
category: "data"
engine: "utility"
---

## How can I track down invalid JSON?

Try `{"name":"demo","ports":[80,443]}` with Format and validate. If your own input fails, check for double quotes around keys, trailing commas and unescaped line breaks inside strings.

## How do I turn a quoted string back into an object?

Choose Unescape a string for `"{\"port\":8080}"`. Paste the result back into the input and format it. To compare objects while ignoring key order, use the JSON mode in [text diff](../diff/).
