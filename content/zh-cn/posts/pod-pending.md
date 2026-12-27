---
title: "Pod 一直 Pending 时，按这个顺序查"
description: "Kubernetes Pod 停在 Pending 时，先读 Events，再按资源、污点、节点选择、存储和配额逐项排除。"
featureimage: "https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/covers/pod-pending.jpg"
date: 2026-12-18T09:00:00+08:00
lastmod: 2026-12-18T09:00:00+08:00
draft: false
tags:
  - Kubernetes
categories:
  - Kubernetes
summary: "Pod 一直 Pending 时，从 Events 入手排查资源、污点、节点选择、存储和配额。"
---

`Pending` 是 Pod 的阶段（`.status.phase`），既可能是在等调度，也可能是分配了节点后还在挂载卷、创建沙箱或拉镜像。`kubectl get pod` 的 `STATUS` 列不等于 Pod 阶段：例如显示 `ImagePullBackOff` 时，阶段仍可能是 `Pending`。

下面的顺序按「先看调度器已经写出来的原因，再逐项排除」来排。命令里的名字换成自己的 Pod 和命名空间。

## 先读 Events，不要先改 YAML

```shell
kubectl get pod <pod> -n <namespace> -o wide
kubectl describe pod <pod> -n <namespace>
```

`describe` 底部的 `Events` 通常已经写了原因。常见的几句可以直接对上后面的检查项：

| Events 里的原因 | 先查什么 |
| --- | --- |
| `Insufficient cpu` 或 `Insufficient memory` | 节点剩余资源是否小于 Pod 的 requests |
| `node(s) had untolerated taint` | Pod 是否声明了对应 toleration |
| `node(s) didn't match Pod's node affinity/selector` | nodeSelector、affinity、节点标签 |
| `pod has unbound immediate PersistentVolumeClaims` | PVC 是否还是 Pending |

在 `describe` 的 `Conditions` 里看 `PodScheduled`，并用 `get pod -o wide` 核对 `NODE`。还没分配节点、`PodScheduled=False` 时，优先查调度事件；如果 `.spec.nodeName` 已设置，优先查节点上的挂载、沙箱、镜像和容器启动。事件为空不代表没有问题：事件可能已过期，也可以检查 Pod 使用的 `schedulerName` 与调度器状态。

如果只有新版本的 Pod 一直 Pending，可以把新旧清单里的 `resources`、`nodeSelector` 和 `tolerations` 放进[文本差异对比](/tools/diff/)逐行检查。比对 YAML 时保留缩进，先去掉密钥和环境变量值。

## 资源和 requests

调度比较的是实际生效的 requests 和节点的可分配资源，不是当前 CPU、内存用量。只写了某项 limit、没写对应 request 时，如果准入没有提供默认 request，Kubernetes 会把 limit 作为 request；命名空间的 LimitRange 也可能填入默认值。应查看 API 中已创建的 Pod，不要只看提交前的 YAML。

```shell
kubectl describe node <node> | sed -n '/Allocated resources/,+8p'
```

对照 Pod 的实际请求量，别漏掉 init 容器和 Pod overhead。如果所有符合其他调度条件的节点都放不下这个 Pod，再根据业务容量判断是否扩容、调整 requests 或迁移其他工作负载。

## 污点和节点选择

控制面节点、专用节点经常带污点。`node(s) had untolerated taint` 表示 Pod 没有容忍这些污点，调度器会跳过对应节点。

```shell
kubectl get nodes -o custom-columns=NAME:.metadata.name,TAINTS:.spec.taints
kubectl get pod <pod> -n <namespace> -o yaml | sed -n '/tolerations:/,/^[^ ]/p'
```

同时看 `nodeSelector` 和 `affinity`。标签写错一个字符，表现也是 Pending，Events 会写成没有节点匹配选择条件。`kubectl get nodes --show-labels` 可以核对节点上实际有的标签。

## 存储和配额

如果事件出现 `pod has unbound immediate PersistentVolumeClaims`，检查 Pod 引用的 PVC。StatefulSet 的 `volumeClaimTemplates` 会为 Pod 创建 PVC，排查时看实际创建的对象。

```shell
kubectl get pvc -n <namespace>
kubectl describe pvc <pvc> -n <namespace>
```

结合 PVC 事件和 StorageClass 的 `volumeBindingMode` 判断：`Immediate` 模式下先排查绑定或动态供给失败；`WaitForFirstConsumer` 模式下，PVC 未绑定可能只是正常等待调度器选取节点。此时应同时检查 Pod 的节点约束、存储拓扑和供给事件，不要手动设置 `nodeName` 来绕过调度器。

如果 Deployment 或 StatefulSet 少了副本、但找不到预期的 Pod，检查其控制器事件。例如 Deployment 管理的 ReplicaSet 可能报告 `FailedCreate`：

```shell
kubectl describe rs <replicaset> -n <namespace>
kubectl describe quota -n <namespace>
```

如果报 `exceeded quota`，通常是 API 在创建 Pod 时拒绝了请求，即使节点有资源也不会生成这个 Pod。按错误列出的配额项处理：可能是 Pod 数量，也可能是 CPU 或内存请求量；不要把它当成已有 Pod 的调度失败。

## 已经分配节点，再查容器为什么没起来

镜像拉取失败时先看 `describe` 里的容器状态和事件；镜像还没拉下来，通常没有容器日志。容器已启动但反复退出时，再用 `--previous` 看上一次运行的日志。多容器 Pod 可用 `-c` 指定容器。

```shell
kubectl describe pod <pod> -n <namespace>
kubectl logs <pod> -n <namespace> --previous
```

把调度失败和容器运行失败分开，排查范围会小很多。

参考：[Pod 生命周期](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/)、[资源请求和限制](https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/)、[StorageClass 绑定模式](https://kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode)和 [ResourceQuota](https://kubernetes.io/docs/concepts/policy/resource-quotas/)。
