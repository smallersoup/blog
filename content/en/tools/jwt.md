---
title: "JWT decoder"
description: "Inspect headers, claims and expiry. Signatures are not verified. Use redacted examples."
type: "toolbox"
weight: 201
tool: "jwt"
label: "JWT decoder"
category: "dev"
engine: "workbench"
---

## How do I read expiry?

Use a redacted three-part token. A numeric exp claim produces a UTC expiry. Decoded claims alone cannot establish identity.

## Where is my input processed?

Processing stays in this tab. Save your result before reloading.
