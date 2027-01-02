---
title: "Base64 encoder and decoder"
description: "Encode UTF-8 text as standard Base64 or Base64URL and decode it back to text."
type: "toolbox"
weight: 32
tool: "base64"
label: "Base64 text converter"
category: "encoding"
engine: "utility"
---

## How do I check a round trip?

Encode `Hello` with standard Base64. Copy `SGVsbG8=` back into the input, choose Decode and run it again. The result should be `Hello`.

## When should I choose Base64URL?

Choose it when the receiving application expects `-` and `_` in place of `+` and `/`. This option also drops trailing `=` padding. For an image file, use the [image Base64 converter](../image-base64/).
