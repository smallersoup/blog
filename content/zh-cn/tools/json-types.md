---
title: "JSON 生成 TypeScript 类型"
seoTitle: "在线 JSON 转 TypeScript 类型｜从示例数据生成类型声明"
description: "根据 JSON 示例生成 TypeScript 类型声明。"
type: "toolbox"
weight: 47
tool: "json-types"
label: "JSON 生成 TypeScript 类型"
category: "data"
engine: "utility"
---

## 从接口样例生成的类型还要检查什么？

输入 `{"id":2,"name":"demo"}`，生成的声明会把 id 推断为 number。再找一份字段缺失或值为 null 的响应，核对是否要手动补充可选属性或联合类型。单份样例只能反映这一次的返回值。
