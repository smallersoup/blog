---
title: "Why Does My Kubernetes Service Have No Ready Endpoints?"
description: "Read EndpointSlices to distinguish missing addresses from unready backends, then verify selectors, readiness probes and target ports."
featureimage: "https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/covers/service-endpoints.jpg"
date: 2026-12-18T10:00:00+08:00
lastmod: 2026-12-18T10:00:00+08:00
draft: false
tags: [Kubernetes]
categories: [Kubernetes]
summary: "An empty EndpointSlice and a list of unready Pods look the same to a client. Here's how to tell them apart and decide what to check next."
---

When a client cannot reach a Service that selects Pods, start with a simple question. Do the EndpointSlices contain any backend addresses? If the answer is yes, check whether any of those backends are ready. The two failures look much the same from the client, but they call for different checks.

Use EndpointSlices for this investigation. Kubernetes has deprecated the older Endpoints API, and its usual output makes it hard to assess the readiness of every backend.

~~~shell
kubectl describe service <service> -n <namespace>
kubectl get endpointslice -n <namespace> -l kubernetes.io/service-name=<service> -o yaml
~~~

Read the Service's `Selector` first. Then inspect **all** the matching slices, paying close attention to `endpoints[].addresses`, `endpoints[].conditions.ready` and `ports`.

## Does the selector match the Pod labels?

A Service uses `spec.selector` to find Pods in its own namespace. A missing label, a typo in a value or a Pod in a different namespace can leave the Service with no endpoints.

~~~shell
kubectl get pods -n <namespace> --show-labels
kubectl get service <service> -n <namespace> -o jsonpath='{.spec.selector}{"\n"}'
~~~

The quickest way to see what the Service selects is to list Pods with the same selector.

~~~shell
kubectl get pods -n <namespace> -l app=demo
~~~

Replace `app=demo` with the Service's complete selector. If the command returns no Pods, check the namespace and the labels before deciding which object to change.

If a Service has no selector and should point to fixed backends, Kubernetes will not discover Pods for it automatically. Maintain an EndpointSlice in the same namespace with the `kubernetes.io/service-name` label. An `ExternalName` Service is a DNS alias, so this troubleshooting procedure does not apply to it.

For a long list of labels, use the [YAML to JSON converter](/en/tools/yaml/) to expand `spec.selector` on the Service and `metadata.labels` on the Pod. Every key and value in the selector must appear in the Pod labels. Extra labels on the Pod are fine.

## Is the Pod ready?

A Pod with an IP address can appear in an EndpointSlice even if it has failed its readiness check. Look for `conditions.ready: false`. Under normal circumstances, the Service will keep that backend out of regular traffic.

The `READY` column in `kubectl get pods` counts containers. For a Pod with several containers, a healthy reading might be `2/2`. Check the `Ready` condition on the Pod itself.

~~~shell
kubectl describe pod <pod> -n <namespace>
~~~

Inspect the `Readiness` probe and the `Ready` entry under `Conditions`. A probe that uses the wrong path or port, or starts too early for the application, can leave you with a running Pod and no ready backend.

Only set `publishNotReadyAddresses: true` on the Service if you specifically need clients to discover Pods before they are ready. For an ordinary application, fix the failing probe.

## Does the target port name match?

If the Service specifies a name for `targetPort`, that name must match the `name` of a container port on the Pod. A selector can match the Pod even when a name mismatch keeps the port out of the endpoints.

~~~yaml
# Service
ports:
  - name: http
    port: 80
    targetPort: http
~~~

~~~yaml
# Pod
ports:
  - name: http
    containerPort: 8080
~~~

Here the client connects to the Service on port `80`. The Service resolves the name `http` to port `8080` on the Pod.

If you use a number for `targetPort`, it must match the port the process actually listens on inside the Pod. In that case, declaring a `containerPort` on the Pod is optional. The client-facing `port` and backend `targetPort` can differ.

## What if the endpoints look right but the connection still fails?

Once you've confirmed a ready address and the correct port, run two tests from a client Pod that has permission to reach the application.

1. Connect to the Pod IP on the backend port.
2. Connect to the Service DNS name on the Service port.

If the direct connection fails too, check the process's listening address and port, then look at NetworkPolicy. If the direct connection works, check whether the Service name resolves. That narrows the remaining investigation to DNS or Service forwarding.

## References

- [Service](https://kubernetes.io/docs/concepts/services-networking/service/)
- [EndpointSlices](https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/)
