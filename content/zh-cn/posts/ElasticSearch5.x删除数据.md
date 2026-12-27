---
title: "Elasticsearch 5.6.10 删除文档、批量清理与删除索引的区别"
description: "回顾 Elasticsearch 5.6.10 删除 type 的报错，区分删除索引和按条件删除文档的范围。"
date: '2019-10-18 13:06:55'
featureimage: "https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/covers/post-13e76338.jpg"
updated: '2019-10-18 13:06:55'
tags: [elasticsearch]
permalink: /201910181306elasticsearch
summary: "用 Elasticsearch 5.x 示例说明如何删除文档、按条件批量删除和删除索引。"
---
> 本文记录的是 2019 年在 Elasticsearch 5.6.10 上的实验。请先在隔离的测试索引中核对删除范围。其他版本请查阅对应版本文档。

首先要说明的是ElasticSearch从2.x开始就已经不支持删除一个type了，所以使用delete命令想要尝试删除一个type的时候会出现如下错误：

```shell
No handler found for uri [/app_logs/event/] and method [DELETE]
```

## 为什么删除 type 会报错？

假如存在一个名为app_logs的index和event的type：

```shell
curl -XDELETE http://192.168.1.102:9200/app_logs/event
```

执行后报错如下：

![image](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/csdnimg/2019101800563038.png)

所以现在如果想要删除type有两种选择： 

***1、***重新设置index。 

***2、***删除type下的所有数据。

如果重新设置index，官方建议：

***https://www.elastic.co/guide/en/elasticsearch/reference/5.4/indices-delete-mapping.html***

> **Delete Mapping**
It is no longer possible to delete the mapping for a type. Instead you should delete the index and recreate it with the new mappings.

## 删除整个索引

如下，删除名为app_logs的index：

```shell
curl -XDELETE http://192.168.1.102:9200/app_logs/
```

![image](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/csdnimg/20191018005630302.png)

删除成功，返回值为：

```json
{
 "acknowledged": true
}
```
## 清理 type 下的文档

想要一次性删除type为event所有数据内容的话，可以参考官方文档：

***https://www.elastic.co/guide/en/elasticsearch/reference/5.4/docs-delete-by-query.html***

其中有讲到，可以通过_delete_by_query限制到一个单独的type，如下，它仅仅会删除index为app_logs下type为event下的所有数据：

```json
curl -X POST "http://192.168.1.102:9200/app_logs/event/_delete_by_query?conflicts=proceed" -H 'Content-Type: application/json' -d'
{
 "query": {
   "match_all": {}
 }
}'
```

![image](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/csdnimg/20191018005630522.jpeg)

删除成功，返回值如下：

```json
{
 "took": 78,
 "timed_out": false,
 "total": 107,
 "deleted": 107,
 "batches": 1,
 "version_conflicts": 0,
 "noops": 0,
 "retries": {
   "bulk": 0,
   "search": 0
 },
 "throttled_millis": 0,
 "requests_per_second": -1.0,
 "throttled_until_millis": 0,
 "failures": []
}

```

也可以一次性删除多个index和多个type下的文档，如下：删除index为app_logs下的type为event的数据；同时删除index为movies下的type为movie的数据。

```shell
curl -X POST "http://192.168.1.102:9200/app_logs,movies/event,movie/_delete_by_query" -H 'Content-Type: application/json' -d'
{
 "query": {
   "match_all": {}
 }
}
'
```

![image](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/csdnimg/20191018005630726.jpeg)

返回值如下：

```json
{
 "took": 93,
 "timed_out": false,
 "total": 61,
 "deleted": 61,
 "batches": 1,
 "version_conflicts": 0,
 "noops": 0,
 "retries": {
   "bulk": 0,
   "search": 0
 },
 "throttled_millis": 0,
 "requests_per_second": -1.0,
 "throttled_until_millis": 0,
 "failures": []
}
```

##  题外话

5.xES提供的Reindex可以直接在搜索集群中对数据进行重建。如下可以直接修改mapping。

如下将index为app_logs改为new_app_logs

```shell
curl -XPOST "http://192.168.1.102:9200/_reindex?pretty" -H 'Content-Type: application/json' -d'
{
 "source": {
   "index": "app_logs"
 },
 "dest": {
   "index": "new_app_logs"
 }
}
'
```

这样执行后，旧的index还是存在的，app_logs和new_app_logs都可以查到旧数据。

![image](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/csdnimg/20191018005630908.gif)




------------

