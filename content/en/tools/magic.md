---
title: "File signature inspector"
description: "Read the first 32 bytes of a local file and identify common image, document and archive formats."
type: "toolbox"
weight: 108
tool: "magic"
label: "File signatures"
category: "dev"
engine: "extra"
---

## Can the file extension disagree with the signature?

Yes. Renaming a PNG leaves its first bytes, `89 50 4E 47`, unchanged. ZIP archives and some Office documents share a signature. A file header alone cannot establish the contents or safety of the whole file.
