---
title: "SQL 格式化"
description: "格式化 SQL，支持 PostgreSQL、MySQL 和 SQLite 等常用方言。"
type: "toolbox"
weight: 49
tool: "sql"
label: "SQL 格式化"
category: "data"
engine: "utility"
---

## 为什么同一条 SQL 在不同数据库中排版有差异？

先选择目标数据库方言，再输入 `select id from users where active = 1 order by id`。格式化后逐行核对筛选条件和排序字段。工具只调整 SQL 文本，语句能否运行还取决于实际数据库、表结构和版本。
