---
title: "YAML and JSON converter"
description: "Convert YAML to JSON, turn JSON back into YAML or format a configuration file."
type: "toolbox"
weight: 44
tool: "yaml"
label: "YAML and JSON"
category: "data"
engine: "utility"
---

## How do I check the type of a YAML value?

Convert `port: 8080` to JSON. Repeat with `port: "8080"` and compare the number with the quoted string. Check indentation if a field appears at the wrong level. Keep your original file because conversion can discard comments and spacing.

## Can I check a TypeScript declaration for this configuration?

Send the YAML result to [JSON to TypeScript](../json-types/). The receiving tool converts YAML to JSON for you. Run it and check the inferred type for `port`.
