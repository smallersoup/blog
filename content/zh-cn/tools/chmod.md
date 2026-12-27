---
title: "Linux 文件权限计算器"
description: "勾选所有者、用户组和其他用户的读写执行权限，生成八进制模式和符号表示。"
type: "toolbox"
weight: 202
tool: "chmod"
label: "Linux 文件权限计算器"
category: "dev"
engine: "workbench"
---

## 怎样得到 755？

给所有者勾选读、写、执行，给用户组和其他用户勾选读和执行。运行后会得到 rwxr-xr-x。示例中的 file 需要换成实际路径。

## 数据在哪里处理？

计算在当前浏览器完成。输入不会写入本地历史，刷新前请保存结果。
