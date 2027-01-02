---
title: "File and text checksum"
description: "Calculate a SHA-256, SHA-384 or SHA-512 digest to check file integrity."
type: "toolbox"
weight: 70
tool: "hash"
label: "File and text checksum"
category: "web"
engine: "utility"
---

## Why do two similar inputs have different checksums?

Select SHA-256 and enter `abc` without a trailing newline. The digest starts with `ba7816bf`. If the values differ, check line endings and character encoding. To include every byte, open the file directly. The limit is 100 MB.
