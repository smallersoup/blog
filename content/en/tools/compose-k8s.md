---
title: "Compose to Kubernetes YAML"
description: "Convert simple images, ports and environment maps into Deployment and Service YAML. Review before deploying."
type: "toolbox"
weight: 206
tool: "compose-k8s"
label: "Compose to Kubernetes YAML"
category: "dev"
engine: "workbench"
---

## How are ports mapped?

8080:80 creates a ClusterIP Service with port 8080 and targetPort 80. It remains internal. Handle interpolation, volumes and custom networks separately.

## Where is my input processed?

Processing stays in this tab. Save your result before reloading.
