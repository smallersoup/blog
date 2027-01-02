---
title: "Unicode escape converter"
description: "Encode and decode Unicode code points, JavaScript escapes and legacy escape sequences."
type: "toolbox"
weight: 33
tool: "unicode"
label: "Unicode escapes"
category: "encoding"
engine: "utility"
---

## Why can a single emoji produce two escapes?

Encode `😀` as a Unicode code point for `\u{1f600}`. JavaScript UTF-16 escapes represent it with a surrogate pair. When decoding, check whether the source uses a backslash or `%u` and choose the matching format.
