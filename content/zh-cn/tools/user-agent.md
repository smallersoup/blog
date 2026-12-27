---
title: "浏览器 User-Agent 分析"
description: "查看当前或粘贴的 User-Agent，识别常见浏览器和系统。"
type: "toolbox"
weight: 67
tool: "user-agent"
label: "浏览器 User-Agent 分析"
category: "web"
engine: "utility"
---

## 如何从请求日志判断浏览器类型？

只复制请求里的 User-Agent 字段值，例如 `Mozilla/5.0 (Windows NT 10.0) Chrome/120.0`。查看解析出的系统和浏览器版本。多个浏览器可能包含相同的兼容标识，字符串也可被修改，结果适合辅助排查。
