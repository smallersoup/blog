---
title: "Service 没有 Endpoints 时怎么查"
description: "Service 已创建但没有后端时，先核对选择器、Pod 是否 Ready，以及端口名是否一致。"
featureimage: "https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/covers/service-endpoints.jpg"
date: 2026-12-18T10:00:00+08:00
lastmod: 2026-12-18T10:00:00+08:00
draft: false
tags:
  - Kubernetes
categories:
  - Kubernetes
summary: "Service 创建后没有可用后端时，按选择器、Pod 就绪状态和端口名逐项检查。"
---

以带选择器的 Service 为例，先区分两种情况：EndpointSlice 没有后端地址，或者已经有地址但没有就绪的后端。这两种情况都可能表现为 Service 连不通，但排查起点不同。

优先看 EndpointSlice；旧的 Endpoints API 已弃用，且旧式输出不适合用来判断所有后端的就绪状态。

```shell
kubectl describe service <service> -n <namespace>
kubectl get endpointslice -n <namespace> -l kubernetes.io/service-name=<service> -o yaml
```

从 Service 的 `Selector` 入手，然后查看所有匹配的 Slice，重点看 `endpoints[].addresses`、`endpoints[].conditions.ready` 和 `ports`。

## 选择器和 Pod 标签对不上

Service 通过 `spec.selector` 选择 Pod。标签少一个、值写错，或者 Pod 实际在另一个命名空间，Endpoints 都会是空的。

```shell
kubectl get pods -n <namespace> --show-labels
kubectl get service <service> -n <namespace> -o jsonpath='{.spec.selector}{"\n"}'
```

用 Service 的选择器直接列 Pod，能马上看出有没有选中对象：

```shell
kubectl get pods -n <namespace> -l app=demo
```

这里的 `app=demo` 换成完整的 Service 选择器。一条 Pod 都没有时，先核对命名空间和标签，再决定该改哪一边。不带选择器、需要指向固定后端的 Service，不会自动发现 Pod；应维护同一命名空间、带 `kubernetes.io/service-name` 标签的 EndpointSlice。`ExternalName` 是 DNS 别名，不适用这套排查流程。

标签很多时，可以把 Service 的 `spec.selector` 和 Pod 的 `metadata.labels` 分别用 [YAML 转 JSON](/tools/yaml/) 展开。选择器里的每一对键和值都要出现在 Pod 标签里，Pod 可以有额外标签。

## Pod 还没有 Ready

已获得 IP 的 Pod 即使没通过就绪检查，也可能出现在 EndpointSlice 中，只是 `conditions.ready: false`，通常不会作为正常流量的后端。`kubectl get pods` 的 `READY` 列是容器计数，多容器 Pod 不一定显示 `1/1`；应核对 Pod 的 `Ready` 条件。

```shell
kubectl describe pod <pod> -n <namespace>
```

看 `Readiness` 探针和 `Conditions` 里的 `Ready`。探针路径、端口或初始延迟不符合进程的实际启动时间，会出现「Pod 在运行，Service 仍然没有后端」。只有明确需要把未就绪的 Pod 也加进后端时，才给 Service 设置 `publishNotReadyAddresses: true`。普通业务不要用它掩盖探针失败。

## 端口名不一致

Service 的 `targetPort` 如果写的是名字，这个名字必须和 Pod 容器端口的 `name` 相同。名字对不上时，选择器可以选中 Pod，对应端口仍然不会出现在 Endpoints 里。

```yaml
# Service
ports:
  - name: http
    port: 80
    targetPort: http
```

```yaml
# Pod
ports:
  - name: http
    containerPort: 8080
```

`targetPort` 写数字时，必须与进程在 Pod 内实际监听的端口一致，不要求 Pod 声明 `containerPort`。Service 的 `port` 是客户端访问 Service 的端口，`targetPort` 是流量转到后端时使用的端口，两者可以不同。

## 有 Endpoints 之后仍然不通

确认存在就绪的后端地址和正确端口后，在有权限的客户端 Pod 里分别测试 Pod IP 加后端端口、Service DNS 名加 Service 端口。如果直连也失败，先看进程监听地址、端口和 NetworkPolicy；如果直连正常但 Service 不通，再区分 DNS 解析问题与 Service 转发问题。

参考：[Service](https://kubernetes.io/docs/concepts/services-networking/service/)和 [EndpointSlice](https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/)。
