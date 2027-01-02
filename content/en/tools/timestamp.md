---
title: "Unix timestamp converter"
description: "Convert Unix seconds or milliseconds to local time and UTC, or look up the timestamp for an ISO date."
type: "toolbox"
weight: 61
tool: "timestamp"
label: "Unix timestamps"
category: "web"
engine: "utility"
---

## Why does my date appear near 1970?

Check the unit. A typical modern Unix timestamp has ten digits in seconds or thirteen in milliseconds. Selecting milliseconds for a seconds value gives a much earlier date.

## How do I compare logs from different time zones?

Choose Date → timestamp and include the offset, for example `2026-12-27T12:00:00+08:00`. Compare the UTC results or timestamps in the same unit.
