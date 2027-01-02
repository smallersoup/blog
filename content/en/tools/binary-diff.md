---
title: "Binary file comparison"
description: "Compare two files byte by byte and inspect changed ranges in hexadecimal and ASCII."
type: "toolbox"
weight: 24
tool: "binary-diff"
label: "Binary file comparison"
category: "compare"
engine: "binary"
---

## How do I find a changed byte?

Choose two files with a combined size of up to 80 MB, compare them and jump to the next difference. Offsets start at zero, so `0x10` points to byte 17.

## Why does a small insertion change so many bytes?

Inserting bytes shifts everything that follows. This view compares the same offsets in both files. Use [text diff](../diff/) to align lines in source files.
