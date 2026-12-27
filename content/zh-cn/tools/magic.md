---
title: "文件头与真实格式查看"
description: "读取本地文件开头的十六进制字节，识别常见图片、文档和压缩格式。"
type: "toolbox"
weight: 108
tool: "magic"
label: "文件头与真实格式查看"
category: "dev"
engine: "extra"
---

## 为什么扩展名和结果不同？

改名不会改变文件头。例如 PNG 的开头是 89 50 4E 47。Office 新格式和普通 ZIP 可能使用同一文件头，仅凭文件头不能确认内部内容或安全性。
