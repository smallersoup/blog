---
title: "JSON and query string converter"
description: "Turn a JSON object into URL query parameters or parse a query string back into JSON."
type: "toolbox"
weight: 42
tool: "json-query"
label: "JSON and query strings"
category: "data"
engine: "utility"
---

## What happens to repeated parameters?

Convert `{"tag":["go","k8s"]}` to get `tag=go&tag=k8s`. In the other direction, repeated keys become arrays. Check numeric values after conversion because query parameters are read as strings.
