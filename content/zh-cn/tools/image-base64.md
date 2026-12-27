---
title: "图片与 Base64 互转"
description: "粘贴、拖入图片生成 Data URL 或纯 Base64，也能从 Base64 还原并下载原格式图片。"
type: "toolbox"
weight: 11
tool: "image-base64"
label: "图片与 Base64 互转"
category: "image"
engine: "image-base64"
---

## 图片转成 Base64 后怎样还原？

选择或粘贴一张 PNG，保留 `data:image/png;base64,` 前缀可直接用于图片的 src 属性。接口只接收编码正文时勾选去除前缀的选项。还原时粘贴完整 Data URL 或纯 Base64，解码后核对预览再下载。
