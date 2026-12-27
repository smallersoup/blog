---
title: "Kubernetes YAML checks"
description: "Check YAML documents, resource identity and common workload containers. Use server dry-run for full validation."
type: "toolbox"
weight: 205
tool: "k8s-check"
label: "Kubernetes YAML checks"
category: "dev"
engine: "workbench"
---

## Can I check multiple resources?

Separate documents with three hyphens on their own line. Error numbering starts at one. Cluster admission, permissions and CRD schemas are outside this check.

## Where is my input processed?

Processing stays in this tab. Save your result before reloading.
