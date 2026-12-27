---
title: "Kubernetes YAML 基础校验"
description: "检查多文档 YAML 语法、资源标识和常见工作负载的容器字段。完整校验请使用目标集群的服务端 dry-run。"
type: "toolbox"
weight: 205
tool: "k8s-check"
label: "Kubernetes YAML 基础校验"
category: "dev"
engine: "workbench"
---

## 能一次检查多个资源吗？

可以。用独占一行的三个短横线分隔资源。报错中的序号从 1 开始。不会连接集群或检查 CRD、权限和准入规则。

## 数据在哪里处理？

计算在当前浏览器完成。输入不会写入本地历史，刷新前请保存结果。
