---
title: "Folder comparison"
description: "Compare files by relative path across two folders and export a report or a merged ZIP."
type: "toolbox"
weight: 23
tool: "folder-diff"
label: "Folder comparison"
category: "compare"
engine: "folder"
---

## How do I find missing files in a backup?

Choose the two folders and compare their contents. The tool pairs paths such as `config/app.yaml`. Filter by Left only or Right only to find files missing from the other folder.

## When should I compare file contents?

Size and modification time give a quick first pass. Two files can share both values and still differ. Compare contents to check each byte, then use [text diff](../diff/) to inspect individual lines.
