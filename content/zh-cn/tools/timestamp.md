---
title: "Unix 时间戳转换"
seoTitle: "Unix 时间戳在线转换｜秒、毫秒、UTC 与本地时间"
description: "把秒级或毫秒级时间戳转换成 UTC 和本地日期，也可输入带时区的时间反查时间戳，用于核对日志与数据库记录。"
card: "转换秒或毫秒时间戳、UTC 日期和本地日期。"
type: "toolbox"
weight: 61
tool: "timestamp"
label: "Unix 时间戳转换"
category: "web"
engine: "utility"
---

## 转换日期为什么落在 1970 年？

当代常见的 10 位时间戳通常按秒计，13 位通常按毫秒计。把秒数误当作毫秒就可能落在 1970 年。输入 `0` 可核对 UTC 起点。反向转换时可写 `2026-01-01T08:00:00+08:00` 明确时区。
