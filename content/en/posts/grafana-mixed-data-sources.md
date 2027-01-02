---
translationKey: grafana-mixed-data-sources
title: "Querying Multiple Data Sources in One Grafana Panel"
date: 2025-06-23T05:15:34Z
lastmod: 2026-10-31T14:00:00+08:00
description: "Configure Grafana's Mixed data source, join tables by a common field, inspect long cell values and choose how to share or export the results."
featureimage: "https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/covers/post-915cb1f4.jpg"
draft: false
author: Small Bowl of Soup
tags: [Grafana]
categories: [Grafana]
summary: "Use Mixed to run queries against different backends in one panel. To see the results in a single table, choose a join field and check the matching rows."
---

I based these notes on [Grafana's example of a dashboard with multiple data sources](https://grafana.com/blog/2024/11/07/how-to-work-with-multiple-data-sources-in-grafana-dashboards-best-practices-to-get-started/). I used the `grafana:10.2.2` image, which supports the Mixed data source. Menu names may differ in other versions.

## Set up multiple data sources in one panel

With `Mixed`, each query in the panel gets its own data source.

1. Configure the data sources in Grafana and make sure each one returns results on its own.
2. Create a panel or open an existing panel in the editor.
3. Under **Queries**, switch the panel's data source to `Mixed`.
4. For query A, select the first data source and enter the query.
5. Click **Add query** to create query B. Select the second data source and enter its query.
6. Check the two sets of results separately. Choose a visualization that fits the data and save the panel.

Each query still uses its own backend's query language. Mixed puts the queries in the same panel. The two databases remain independent.

## Why does the table show separate results?

Each query can return its own data frame. Selecting Mixed leaves the frames separate, even when they have a field in common.

To combine them, open **Transformations**, add **Join by field** and select the field to join on. Check that the field means the same thing in both results and that the values match. Choose the join mode based on the rows you want to keep and whether you're working with tables or time series.

- `INNER` keeps only rows with a match.
- `OUTER` can keep unmatched rows as well. Grafana 10.1 added `OUTER (TABULAR)` for outer joins on tabular data.

I check the raw results and field types first, then inspect the transformed table. Two queries that cover different time ranges or use incompatible join fields can make a perfectly healthy data source look broken.

For large results, narrow the query at the source before applying transformations in Grafana.

## Reading long text in a table cell

The Grafana community has a [discussion about wrapping text in Grafana 10 tables](https://community.grafana.com/t/wrapping-text-in-latest-grafana-10-table/110982).

Under **Overrides**, enable **Cell value inspect**. Hover over a cell that contains a long block of text. A small icon appears on the right. Click it to read the full value.

That opens a preview. Automatic wrapping inside the table is a separate feature, so check which wrapping options your version offers.

## Sharing a panel or dashboard

Before sharing, find out whether the recipient can sign in and whether they need live data.

### Anonymous access

Grafana can let viewers open dashboards without signing in. This can be useful on an internal network where the intended audience already has permission to see the data.

Edit the `[auth.anonymous]` section in `grafana.ini` and restart Grafana after saving the file.

~~~ini
[auth.anonymous]
enabled = true
org_role = Viewer
~~~

Anonymous users inherit the Viewer permissions of the relevant organization. **Check what that role can see.** The setting can expose more than the single panel you wanted to share.

### Panel and dashboard snapshots

A snapshot captures the data visible at the moment you publish it and gives that copy its own URL.

1. Open **Share → Snapshot → Publish Snapshot** on the dashboard.
2. Copy the public URL. Anyone with the link can view the snapshot.

The snapshot **does not refresh** as the source data changes.

### Share links for signed-in users

Use **Share** to copy a link to a dashboard or panel. Grafana still checks access permissions. An external user who lacks access cannot open the panel just by following the link.

### Reverse proxies and access control

Nginx or Apache can expose selected URLs through a reverse proxy. Grafana's backend permissions still determine which data a visitor can access.

### Embedding a panel in a web page

Under **Share → Embed**, get the iframe code for your page. For an embed that visitors can open without signing in, Grafana must allow anonymous access.

## What to check before publishing

- Inspect the metrics, field values and series names for sensitive information. Use sanitized data for public demos.
- For a point-in-time view, consider a snapshot. It still contains the data visible when you published it, even if Grafana removes details such as the queries.
- For a live view without sign-in, review the full scope of anonymous access. A regular share link remains subject to the recipient's permissions.

Choose the simplest option that limits access to the data your audience needs.

## Exporting table data

Open **Inspect** on the panel to export the data. You can export a combined result from several data sources.

Check **Apply panel transformations** before you export. Its setting determines whether you get the original query results or the data after the panel's transformations.

Use the [CSV to JSON converter](/en/tools/csv/) to check the field name for each column. For a troubleshooting note, copy a few rows from a spreadsheet into the [Markdown table generator](/en/tools/table/).

## References

- [Grafana data sources and Mixed](https://grafana.com/docs/grafana/latest/datasources/)
- [Working with multiple data sources in Grafana dashboards](https://grafana.com/blog/how-to-work-with-multiple-data-sources-in-grafana-dashboards-best-practices-to-get-started/)
- [Join by field and its modes](https://grafana.com/docs/learning-paths/data-transformation/join-by-field/)
- [Tabular outer joins in Grafana 10.1](https://grafana.com/docs/grafana/latest/whatsnew/whats-new-in-v10/whats-new-in-v10-1/)
- [Table visualization and cell inspection](https://grafana.com/docs/grafana/latest/visualizations/panels-visualizations/visualizations/table/)
- [Sharing dashboards and panels](https://grafana.com/docs/grafana/latest/visualizations/dashboards/share-dashboards-panels/)
