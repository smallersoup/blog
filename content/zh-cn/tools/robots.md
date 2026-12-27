---
title: "robots.txt 生成"
description: "根据 User-agent、Allow、Disallow 和 Sitemap 生成规则。"
type: "toolbox"
weight: 64
tool: "robots"
label: "robots.txt 生成"
category: "web"
engine: "utility"
---

## 如何为站点生成抓取规则？

User-agent 填 `*`，规则区单独写一行 `Disallow: /drafts/`，再填写完整的 Sitemap 地址。将生成的文件放到站点根目录后，访问 `/robots.txt` 核对 CDN 实际返回的内容。私密页面仍需独立的访问控制。
