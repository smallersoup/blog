---
title: "JWT 解析器"
description: "解码令牌头和载荷，查看过期时间。仅供检查，不验证签名，请使用脱敏示例。"
type: "toolbox"
weight: 201
tool: "jwt"
label: "JWT 解析器"
category: "dev"
engine: "workbench"
---

## 怎样判断令牌是否过期？

使用脱敏的三段式令牌。若载荷含数值型 exp，结果中的 expiry 会显示 UTC 时间。解码结果不能证明身份或令牌有效性。

## 数据在哪里处理？

计算在当前浏览器完成。输入不会写入本地历史，刷新前请保存结果。
