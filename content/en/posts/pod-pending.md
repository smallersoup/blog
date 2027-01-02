---
title: "Why Is My Kubernetes Pod Stuck in Pending?"
description: "Use Pod events and scheduling conditions to check requests, taints, node selection, storage and quotas before changing a manifest."
featureimage: "https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/covers/pod-pending.jpg"
date: 2026-12-18T09:00:00+08:00
lastmod: 2026-12-18T09:00:00+08:00
draft: false
tags: [Kubernetes]
categories: [Kubernetes]
summary: "Has the scheduler picked a node yet? That one check tells you whether to investigate placement or look at what the kubelet is doing."
---

A Pod can spend time in `Pending` while the scheduler looks for a node. It can also stay there **after** the scheduler picks one, while the kubelet mounts volumes, creates the Pod sandbox or pulls an image.

The Pod's phase lives in `.status.phase`. The `STATUS` column in `kubectl get pod` can tell you something more specific. For example, it can show `ImagePullBackOff` while the phase is still `Pending`.

I start with the reason Kubernetes has already recorded. Substitute your Pod name and namespace in the commands below.

## Read the events before editing the YAML

~~~shell
kubectl get pod <pod> -n <namespace> -o wide
kubectl describe pod <pod> -n <namespace>
~~~

Look at `Events` at the bottom of the `describe` output. A few messages tell you exactly where to start.

| Event message | First thing to check |
| --- | --- |
| `Insufficient cpu` or `Insufficient memory` | Can any eligible node fit the Pod's resource requests? |
| `node(s) had untolerated taint` | Does the Pod have a toleration for the taint? |
| `node(s) didn't match Pod's node affinity/selector` | Compare `nodeSelector` and affinity rules with the node labels. |
| `pod has unbound immediate PersistentVolumeClaims` | Is the claim still `Pending`? |

Find `PodScheduled` under `Conditions` in the description and compare it with the `NODE` column in the wide listing.

- If `PodScheduled=False` and the Pod has no node, start with the scheduling events.
- If `.spec.nodeName` already has a value, check volume mounts, sandbox creation, image pulls and container startup on that node.

Events can expire. If the list is empty, check the Pod's `schedulerName` and the health of that scheduler.

If only the new release gets stuck, use the [text diff tool](/en/tools/diff/) to compare `resources`, `nodeSelector` and `tolerations` in the two manifests line by line. Keep the YAML indentation intact and remove secrets and environment variable values first.

## Check the requests that actually took effect

The scheduler checks whether the Pod's requests fit within the node's allocatable resources after accounting for existing requests. A node can look idle in a CPU or memory usage chart and still have too little capacity left to schedule another Pod.

Look at the Pod stored in the API. A namespace `LimitRange` can supply defaults. If you specify a limit for a resource and omit the request, Kubernetes uses the limit as the request unless an admission mechanism has already supplied a default.

~~~shell
kubectl describe node <node> | sed -n '/Allocated resources/,+8p'
~~~

Compare that output with the Pod's effective requests. Include init containers and Pod overhead in your calculation. If the Pod cannot fit on any node that meets its other constraints, use the workload's actual capacity needs to decide whether to add nodes, adjust the requests or move other workloads.

## Check taints and node selection

Control plane nodes and nodes dedicated to particular workloads often carry taints. The event `node(s) had untolerated taint` means the scheduler ruled out those nodes because the Pod lacked a matching toleration.

~~~shell
kubectl get nodes -o custom-columns=NAME:.metadata.name,TAINTS:.spec.taints
kubectl get pod <pod> -n <namespace> -o yaml | sed -n '/tolerations:/,/^[^ ]/p'
~~~

Check `nodeSelector` and `affinity` as well. A single mistyped character in a label can leave the Pod pending. The events will say that no node matched the selection criteria. Run `kubectl get nodes --show-labels` to see which labels the nodes actually have.

## Check storage and quotas

If you see `pod has unbound immediate PersistentVolumeClaims`, inspect the persistent volume claims (PVCs) the Pod references. For a StatefulSet, look at the claims it created from `volumeClaimTemplates`.

~~~shell
kubectl get pvc -n <namespace>
kubectl describe pvc <pvc> -n <namespace>
~~~

Read the PVC events alongside the StorageClass's `volumeBindingMode`.

- With `Immediate`, look for a binding or dynamic provisioning failure.
- With `WaitForFirstConsumer`, the claim may simply be waiting for the scheduler to select a node. Check the Pod's placement constraints, storage topology and provisioning events together. Leave `nodeName` unset so the scheduler can make that decision.

Sometimes a Deployment or StatefulSet has too few replicas and you **cannot find the missing Pod at all**. Check the controller's events. For example, a ReplicaSet managed by a Deployment might report `FailedCreate`.

~~~shell
kubectl describe rs <replicaset> -n <namespace>
kubectl describe quota -n <namespace>
~~~

An `exceeded quota` message usually means the API rejected the request to create the Pod. Even a node with plenty of capacity cannot help until the Pod exists. Check the quota named in the error. You may have hit a limit on the number of Pods, requested CPU or requested memory.

## If the Pod has a node, investigate container startup

For an image pull failure, start with the container state and events in `describe`. Until the node has pulled the image, there are usually no container logs to read. If the container starts and repeatedly exits, use `--previous` to get the logs from the last run. For a Pod with several containers, specify one with `-c`.

~~~shell
kubectl describe pod <pod> -n <namespace>
kubectl logs <pod> -n <namespace> --previous
~~~

Checking for a node assignment first saves time. Once you know the scheduler has finished, you can focus on what happened on the node.

## References

- [Pod Lifecycle](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/)
- [Resource Management for Pods and Containers](https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/)
- [StorageClass volume binding modes](https://kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode)
- [Resource Quotas](https://kubernetes.io/docs/concepts/policy/resource-quotas/)
