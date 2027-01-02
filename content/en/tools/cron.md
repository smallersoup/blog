---
title: "Cron schedule preview"
description: "Enter a five- or six-field cron expression and see the next ten runs in your local time zone."
type: "toolbox"
weight: 106
tool: "cron"
label: "Cron schedule preview"
category: "dev"
engine: "extra"
---

## How do I check a weekday schedule?

Run `0 9 * * 1-5` to preview weekday mornings at 09:00. A six-field expression has an extra seconds field at the start. Compare your browser’s time zone with the one used by your scheduler.

## Can I build a schedule from a form?

Use the [cron builder](../cron-builder/) to choose a schedule, then paste its expression here to review the upcoming dates.
