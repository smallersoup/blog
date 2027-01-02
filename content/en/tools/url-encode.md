---
title: "URL encoder and decoder"
description: "Encode or decode a URL component, a complete URL or form data while preserving special characters."
type: "toolbox"
weight: 31
tool: "url-encode"
label: "URL encoding"
category: "encoding"
engine: "utility"
---

## How do I keep an ampersand in a parameter value?

Choose URL component for `a&b` to get `a%26b`. With a complete address, select Full URL to preserve path and query separators.

## Why do some spaces become plus signs?

Form encoding turns `a b+c` into `a+b%2Bc`. Decode it in the same mode to recover the space and literal plus sign. The URL component mode encodes a space as `%20`.
