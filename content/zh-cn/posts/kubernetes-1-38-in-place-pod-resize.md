---
title: "给运行中的 Pod 加 CPU 和内存｜Kubernetes 1.38 实测"
description: "Kubernetes 1.38 将 Pod 级 CPU 和内存原地调整转为稳定版，结合 KWOK 虚拟节点实测调度器、cgroup v2 与 kuberc 行为。"
featureimage: "https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/covers/kubernetes-138.jpg"
date: 2026-12-19T00:30:00+08:00
lastmod: 2026-12-19T00:30:00+08:00
draft: false
tags:
  - Kubernetes
  - 云原生
categories:
  - Kubernetes
summary: "结合 KWOK 虚拟节点，记录 Kubernetes 1.38 Pod 级 CPU 和内存原地调整实验。"
---

一个 Pod 跑着跑着，CPU 或内存不够用了，能不能把它的预算直接调大？Kubernetes 1.38 把 **Pod 级 CPU 和内存的原地调整**转成了稳定版。我用一组小实验看看资源申请改完以后，调度器会怎么放下一个 Pod。

这次实验用 KWOK 模拟工作节点。

## Pod 原地扩容

Kubernetes 从 1.27 开始就能给运行中的**单个容器**原地调 CPU 和内存，1.33 进 Beta，1.35 转为稳定版。后来整组容器也有了一份共享预算，写在 Pod 的 `spec.resources` 里。这份 **Pod 级预算的原地调整**在 1.35 还是 Alpha，1.36 进 Beta，到 1.38 才转为稳定版。

1.35 还引入了另一项能力，叫 `RestartAllContainers`。容器按指定退出码结束时，kubelet 可以在保留 Pod UID、IP 和卷的情况下，把同一个 Pod 里的容器全部重启。它在 1.36 进 Beta。本文用的 `/resize` 则是提交新的 CPU 和内存预算。如果某个容器的生效配额变了，是否重启该容器由它的 `resizePolicy` 决定。

演练节点有 1 核 CPU、1 GiB 内存。我建了一个叫 resize-demo 的 Pod，把资源预算直接写在 Pod 的 spec.resources 里。

~~~yaml
spec:
  resources:
    requests:
      cpu: 100m
      memory: 64Mi
    limits:
      cpu: 500m
      memory: 128Mi
  containers:
  - name: app
    image: busybox:1.37
    command: [sleep, '600']
~~~

这次只放一个容器，方便核对调度器会怎样算账。我用 /resize 把 CPU 请求从 100m 提到 250m，内存请求从 64Mi 提到 96Mi。

~~~bash
kubectl -n drill patch pod resize-demo --subresource=resize --type=merge \
  -p '{"spec":{"resources":{"requests":{"cpu":"250m","memory":"96Mi"}}}}'
~~~

命令第一次跑完，API 返回了 `Forbidden`。这个虚拟节点还没声明支持 Pod 级原地调资源。我用下面这条命令写入 KWOK 虚拟节点的 `status.declaredFeatures`。实际工作节点的能力由 kubelet 上报。

~~~bash
kubectl patch node kwok-node-142 --subresource=status --type=merge \
  -p '{"status":{"declaredFeatures":["InPlacePodLevelResourcesVerticalScaling"]}}'
~~~

再执行一次前面的 `/resize` 命令，API 保存了新的资源配置。前后查询出来的 Pod UID 完全相同，资源请求从 100m 和 64Mi 变成了 250m 和 96Mi，而且屏幕上那一列还是 Running。

复现实验时，可以用 [JSON 格式化与校验](/tools/json/) 展开 `-p` 后单引号内的内容，确认改动位于 `spec.resources.requests` 下。

随后读到的 `status.resources` 仍然为空。

![更新前后的 Pod UID 和资源请求](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/kubernetes-138/02-resize-same-uid.png)

`status.resources` 记录 kubelet 已应用到 Pod 的资源。这组输出能确认 API 保存了新的请求量。

## 调度器怎样使用新的 CPU 请求

节点只有 1 核，刚改过的 Pod 请求 250m，账面上还剩 750m。我先放一个请求 800m 的新 Pod。它停在 Pending，调度事件里写着 Insufficient cpu。再放一个请求 700m 的 Pod，这回调度器把它放到了同一台节点上。

![调度器如何处理 800m 和 700m](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/kubernetes-138/03-scheduler-cpu.png)

我特意把两次请求放在 750m 两边。800m 这个数有讲究。按扩容前的 100m 来算，它有位置。现在它排不进去，700m 却能进去，这就把 patch 返回的那句 patched 又往前验证了一步。调度器已经按新的请求量在算了。

## 工作节点要用什么内核

要在 Linux 工作节点上真正调整 Pod 级预算，需要启用 **cgroup v2**。Kubernetes 官方给 cgroup v2 节点列出的内核要求是 **Linux 5.8 或更新版本**。可以用 `uname -r` 看内核版本，再用 `stat -fc %T /sys/fs/cgroup/` 确认实际启用的是 cgroup v2，输出应为 `cgroup2fs`。

容器运行时也要跟得上。官方推荐使用支持 `UpdatePodSandboxResources` 的版本，例如 **containerd 2.3.0+** 或 **CRI-O 1.33.0+**。旧运行时缺少这个接口时，kubelet 会尽力处理。

## kuberc 的命令别名和默认参数

大家很熟悉的 kubeconfig 放的是连哪台集群、用哪个身份。至于我想把 get pods -o wide 少打几个字，这属于客户端的个人偏好。v1.38 把 kuberc 升到了稳定版，配置 API 也有了 kubectl.config.k8s.io/v1。

我给它写了一个叫 getpods 的别名，让它调用 get，前面加上参数 pods，默认输出设成 wide。

~~~yaml
apiVersion: kubectl.config.k8s.io/v1
kind: Preference
aliases:
- name: getpods
  command: get
  prependArgs:
  - pods
  options:
  - name: output
    default: wide
~~~

~~~bash
KUBERC=./lab.kuberc kubectl getpods -n drill
KUBERC=./lab.kuberc kubectl getpods -n drill -o name
~~~

第一条出来的是熟悉的宽表，多了 IP 和 NODE 等列。第二条只回了 pod/resize-demo，因为显式写的 -o name 优先于别名里的默认值。这个细节比缩写本身更对我的胃口。看一眼列表随手打个别名，管道里要接资源名时，照样可以把输出格式写清楚。演练时用 KUBERC 把这份偏好限定在本次命令，方便拿同一份配置反复比较。

![kuberc 别名与显式输出选项](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/kubernetes-138/04-kuberc-alias.png)

还有个实际场景。你从聊天窗口复制一段排查命令，用自己的终端跑了一遍。旁边的同事也复制了，结果两个人屏幕上的列对不上。各自的本地偏好都有可能参与进来。真要把命令放进值班文档，像输出格式这种会影响后续步骤的参数，写在命令本身更容易交接。

## 这项能力对业务有什么用

以前，想给跑到一半的任务加内存，常见做法是改模板，再让控制器换一个 Pod。现在像模型加载时 CPU 吃紧、预热过后 CPU 又空下来的服务，可以在同一个 Pod 上把预算调高再调低。跑得久的批处理也多了一个选择，符合原地调整条件时，能省下一次重建 Pod 的成本。

## 参考链接

- [Kubernetes 1.38 发布公告](https://kubernetes.io/blog/2026/12/16/kubernetes-v1-38-release/)
- [Kubernetes 1.35 容器级原地调整公告](https://kubernetes.io/blog/2025/12/19/kubernetes-v1-35-in-place-pod-resize-ga/)
- [Pod 原地重启设计](https://www.kubernetes.dev/resources/keps/5532/)
- [原地重启行为](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#restart-all-containers)
- [Pod 级资源调整](https://kubernetes.io/docs/tasks/configure-pod-container/resize-pod-resources/)
- [Kubernetes 的 cgroup v2 要求](https://kubernetes.io/docs/concepts/architecture/cgroups/#requirements)
- [Pod 级调整设计](https://www.kubernetes.dev/resources/keps/5419/)
- [运行时要求](https://kubernetes.io/docs/tasks/configure-pod-container/resize-pod-resources/#before-you-begin)
- [kuberc 配置文档](https://kubernetes.io/docs/tasks/extend-kubectl/configure-kuberc/)
