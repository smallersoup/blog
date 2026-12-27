---
title: "Crontab 执行时间计算"
description: "解析五段或六段 Cron 表达式，列出接下来十次执行时间。"
type: "toolbox"
weight: 106
tool: "cron"
label: "Crontab 执行时间计算"
category: "dev"
engine: "extra"
---

## 怎样查看每周一至周五的执行日期？

输入 0 9 * * 1-5 查看工作日上午九点的执行时间。五段从分钟开始，六段从秒开始。输出使用浏览器本地时区，请和服务器时区核对。
