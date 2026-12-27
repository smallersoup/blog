---
title: "YAML 与 JSON 互转"
seoTitle: "YAML 转 JSON、JSON 转 YAML 与在线校验"
description: "在浏览器中转换 YAML 和 JSON，格式化配置文件，核对 Kubernetes 清单中的缩进、数组层级和字段类型。"
card: "转换 YAML 和 JSON，支持 YAML 格式化和校验。"
type: "toolbox"
weight: 44
tool: "yaml"
label: "YAML 与 JSON 互转"
category: "data"
engine: "utility"
---

## 如何检查配置中的数字和字符串？

输入 `port: 8080` 转成 JSON，端口值是数字。再给 8080 加上双引号，观察结果变为字符串。层级不对时检查缩进是否用了空格。转换过程中注释和排版可能丢失，建议保留原文件。

## 如何把 JSON 接口样例转换为 YAML 再生成 TypeScript？

在 [JSON 格式化工具](../json/)校验 `{"port":8080}`，点「传到YAML」。运行后得到 `port: 8080`，再点「传到TypeScript」，接收页会先把 YAML 解析为 JSON。运行后检查 port 的类型是否为 number。
