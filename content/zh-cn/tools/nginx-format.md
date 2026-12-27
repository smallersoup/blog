---
title: "Nginx 配置格式化"
description: "按配置块和分号整理缩进，保留注释与引号。适合普通配置，不支持内嵌 Lua。"
type: "toolbox"
weight: 207
tool: "nginx-format"
label: "Nginx 配置格式化"
category: "dev"
engine: "workbench"
---

## 排版后怎样确认配置可用？

先对比原文，尤其检查带正则表达式、变量和转义符的指令，再在目标环境运行 nginx -t。

## 数据在哪里处理？

计算在当前浏览器完成。输入不会写入本地历史，刷新前请保存结果。
