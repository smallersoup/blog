---
title: "Nginx config formatter"
description: "Indent standard configuration blocks while preserving comments and quotes. Embedded Lua is unsupported."
type: "toolbox"
weight: 207
tool: "nginx-format"
label: "Nginx config formatter"
category: "dev"
engine: "workbench"
---

## How do I check the result?

Compare directives containing regular expressions, variables or escapes with the original. Run nginx -t in the target environment.

## Where is my input processed?

Processing stays in this tab. Save your result before reloading.
