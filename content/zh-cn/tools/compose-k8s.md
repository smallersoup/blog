---
title: "Docker Compose 转 Kubernetes YAML"
description: "将简单服务的镜像、端口、环境变量转换为 Deployment 和 Service。遇到未支持的配置会提示，部署前请复核。"
type: "toolbox"
weight: 206
tool: "compose-k8s"
label: "Docker Compose 转 Kubernetes YAML"
category: "dev"
engine: "workbench"
---

## 端口映射怎样转换？

例如 8080:80 会生成端口 8080、目标端口 80 的 ClusterIP 服务。它仅供集群内访问。变量替换、卷和自定义网络需单独处理。

## 数据在哪里处理？

计算在当前浏览器完成。输入不会写入本地历史，刷新前请保存结果。
