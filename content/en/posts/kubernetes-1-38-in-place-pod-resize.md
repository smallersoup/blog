---
title: "Resizing a Running Pod in Kubernetes 1.38"
description: "A KWOK experiment with Pod-level CPU and memory requests, scheduler decisions, cgroup v2 requirements and kuberc aliases."
featureimage: "https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/covers/kubernetes-138.jpg"
date: 2026-12-19T00:30:00+08:00
lastmod: 2026-12-19T00:30:00+08:00
draft: false
tags: [Kubernetes, Cloud Native]
categories: [Kubernetes]
summary: "After raising a Pod's CPU request from 100m to 250m, I tried to schedule two more Pods on a one-core KWOK node. Only one of them fit."
---

What happens when a running Pod needs more CPU or memory? Can you raise its budget without replacing it? Kubernetes 1.38 made **in-place resizing of Pod-level CPU and memory** stable. I wanted to see how changing a request would affect the scheduler's next decision.

I used KWOK to simulate a worker node for this experiment.

## Resizing a Pod in place

Kubernetes introduced in-place CPU and memory resizing for **individual containers** in 1.27. It reached beta in 1.33 and became stable in 1.35. Later, containers in a Pod gained a shared resource budget under `spec.resources`. Resizing **that shared budget** in place was an alpha feature in 1.35, reached beta in 1.36 and became stable in 1.38.

Version 1.35 also introduced `RestartAllContainers`. When a container exits with a specified code, the kubelet can restart all the containers in that Pod while preserving its UID, IP address and volumes. That feature reached beta in 1.36. In this experiment I used the `/resize` subresource to submit a new CPU and memory budget. If a container's effective allocation changes, its `resizePolicy` determines whether it needs a restart.

My test node had one CPU core and 1 GiB of memory. I created a Pod called `resize-demo` and set its budget directly in the Pod's `spec.resources`.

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

I used just one container to make the scheduler's arithmetic easy to check. I then sent a request to `/resize` to raise the CPU request from `100m` to `250m` and the memory request from `64Mi` to `96Mi`.

~~~bash
kubectl -n drill patch pod resize-demo --subresource=resize --type=merge \
  -p '{"spec":{"resources":{"requests":{"cpu":"250m","memory":"96Mi"}}}}'
~~~

The API returned `Forbidden` on my first attempt. The simulated node hadn't declared support for Pod-level in-place resizing. I added the feature to `status.declaredFeatures` on the KWOK node. On a real worker, the kubelet reports the node's capabilities.

~~~bash
kubectl patch node kwok-node-142 --subresource=status --type=merge \
  -p '{"status":{"declaredFeatures":["InPlacePodLevelResourcesVerticalScaling"]}}'
~~~

I ran the `/resize` command again and the API saved the new configuration. The Pod had exactly the same UID before and after the change. The requests went from `100m` and `64Mi` to `250m` and `96Mi`, and the status column still read `Running`.

To check your patch, paste the JSON between the single quotes after `-p` into the [JSON formatter and validator](/en/tools/json/). The changes should be under `spec.resources.requests`.

When I checked again, `status.resources` was still empty.

![The Pod keeps its UID as the CPU and memory requests change](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/kubernetes-138/02-resize-same-uid.png)

The kubelet uses `status.resources` to report what it has applied to the Pod. This output confirmed that the API had saved my request. Since KWOK simulated the node, the experiment couldn't show how the new requests would affect the Pod's cgroup on a real worker.

## Which CPU request does the scheduler use?

The node had a single core. With `250m` reserved for the resized Pod, that left `750m`. I submitted another Pod requesting `800m`. It stayed in `Pending` with an `Insufficient cpu` event. Then I tried a Pod requesting `700m`. The scheduler placed it on the same node.

![The scheduler rejects the 800m request and accepts the 700m request](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/kubernetes-138/03-scheduler-cpu.png)

I chose the two values on either side of `750m` deliberately. The `800m` Pod would have fit under the original `100m` request. Seeing it fail while the `700m` Pod got through told me something the API's `patched` response alone couldn't tell me. The scheduler was already using the new request.

## What kernel does the worker need?

Applying a Pod-level resize on a Linux worker requires **cgroup v2**. Kubernetes lists **Linux 5.8 or later** as the kernel requirement for cgroup v2 nodes. Check the kernel version with `uname -r`. Then run `stat -fc %T /sys/fs/cgroup/` to see which cgroup version the node actually uses. For v2, expect `cgroup2fs`.

The container runtime matters too. The Kubernetes documentation recommends a runtime that supports `UpdatePodSandboxResources`, such as **containerd 2.3.0 or later** or **CRI-O 1.33.0 or later**. The kubelet makes a best effort with older runtimes that lack the interface.

## Command aliases and defaults in kuberc

My kubeconfig says which cluster to connect to and which identity to use. Saving a few keystrokes on `get pods -o wide` is a client preference. Kubernetes 1.38 made kuberc stable and introduced the `kubectl.config.k8s.io/v1` configuration API.

I defined an alias called `getpods`. It runs `get`, prepends `pods` to the arguments and sets the default output format to `wide`.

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

The first command gave me the familiar wide table, including the `IP` and `NODE` columns. The second returned just `pod/resize-demo`. An explicit `-o name` takes precedence over the alias default.

That detail is my favorite part. I can use a short alias to glance at a list and still request names explicitly when I'm piping the output to another command. Setting `KUBERC` for one command at a time also let me repeat the experiment with the same preferences.

![The getpods alias uses wide output by default and honors an explicit -o name](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/kubernetes-138/04-kuberc-alias.png)

Imagine copying a troubleshooting command from a chat and running it alongside a colleague. You both pasted the same command, yet the columns on your screens differ. Local preferences can explain that. In an on-call runbook, spell out options such as the output format whenever later steps depend on them.

## Where in-place resizing helps

Giving a long-running job more memory used to mean editing a template and waiting for a controller to replace the Pod. A service might need substantial CPU while it loads a model, then leave much of that CPU idle after warm-up. Now you can raise and lower the budget on the same Pod. Long batch jobs that qualify for in-place resizing can also avoid the cost of recreating a Pod mid-run.

## References

- [Kubernetes 1.38 release announcement](https://kubernetes.io/blog/2026/12/16/kubernetes-v1-38-release/)
- [Container-level resizing in Kubernetes 1.35](https://kubernetes.io/blog/2025/12/19/kubernetes-v1-35-in-place-pod-resize-ga/)
- [Design for restarting a Pod in place](https://www.kubernetes.dev/resources/keps/5532/)
- [Restarting all containers in a Pod](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#restart-all-containers)
- [Resizing Pod-level resources](https://kubernetes.io/docs/tasks/configure-pod-container/resize-pod-resources/)
- [Kubernetes requirements for cgroup v2](https://kubernetes.io/docs/concepts/architecture/cgroups/#requirements)
- [Design for Pod-level resizing](https://www.kubernetes.dev/resources/keps/5419/)
- [Container runtime requirements](https://kubernetes.io/docs/tasks/configure-pod-container/resize-pod-resources/#before-you-begin)
- [Configuring kuberc](https://kubernetes.io/docs/tasks/extend-kubectl/configure-kuberc/)
