# 历史文章引用复核

2026 年 12 月 31 日的[首次完整周检](https://github.com/smallersoup/blog/actions/runs/52802659621)检查了 3,623 个不同地址。119 处错误中，80 处是 Reddit 分享按钮返回 403，14 处为 404。另有 1 次超时。错误次数包含同一地址在不同位置的引用。

下表记录这 14 处 404 的处理结果，涉及 11 篇文章和 10 个不同地址。保留文章原网址、图床映射和历史引用线索。

| 引用页面 | 原地址或原编号 | 处理结果 |
|---|---|---|
| [Beego 与 curl](https://kubeinfo.cn/posts/beego与curl三件事/)、[生成可执行文件](https://kubeinfo.cn/posts/go语言生成可执行文件/) | `github.com/astaxie/beego/issues/1831` | 改为 [Beego 原议题](https://github.com/beego/beego/issues/1831) |
| [Pod Exec](https://kubeinfo.cn/posts/kubernetespodexec接口调用/) | `kubernetes-client/java` 主分支的 ExecExample.java | 使用与文中依赖一致的 [4.0.0 版本示例](https://github.com/kubernetes-client/java/blob/client-java-parent-4.0.0/examples/src/main/java/io/kubernetes/client/examples/ExecExample.java) |
| [调度扩展](https://kubeinfo.cn/posts/kubescheduler调度扩展/) | `kubernetes/community` 的 scheduler_extender.md | 两处更新为[官方提案归档](https://github.com/kubernetes/design-proposals-archive/blob/main/scheduling/scheduler_extender.md) |
| [垃圾收集](https://kubeinfo.cn/posts/kubernetes垃圾回收器garbagecollector源码分析/)、[源码分析三](https://kubeinfo.cn/posts/kubernetes垃圾回收器garbagecollector源码分析三/)、[Operator](https://kubeinfo.cn/posts/开发一个operator扩展kubernetes的能力/) | `kubernetes.io/zh/docs/concepts/workloads/controllers/garbage-collection/` | 更新为[官方中文文档](https://kubernetes.io/zh-cn/docs/concepts/architecture/garbage-collection/) |
| [批量删除](https://kubeinfo.cn/posts/如何批量删除k8s资源对象/) | `kubernetes-api/v1.10/#delete-collection-524` | 旧锚点对应批量删除 PersistentVolume，改为[同一操作的现行文档](https://kubernetes.io/docs/reference/kubernetes-api/core/persistent-volume-v1/#delete-delete-collection)并注明版本差异 |
| [自定义资源](https://kubeinfo.cn/posts/kubernetes自定义资源对象高级功能/) | `kubernetes.feisky.xyz/cha-jian-kuo-zhan/api/customresourcedefinition` | 改为[原指南的新路径](https://kubernetes.feisky.xyz/extension/api/customresourcedefinition) |
| [代码自动生成](https://kubeinfo.cn/posts/k8s自定义资源类型代码自动生成/) | `kubernetes/code-generator#21`、`#55` | 仓库已停用 Issues。保留两张原讨论截图和议题编号。第 21 号另附[引用原讨论的回复](https://github.com/kubernetes/kubernetes/issues/79149#issuecomment-504128650)。两条完整讨论均未恢复 |
| [Operator](https://kubeinfo.cn/posts/开发一个operator扩展kubernetes的能力/) | `github.com/smallersoup/middleware-operator-manager` | 原仓库无法公开读取。链接到[第三方保存的原作者提交](https://github.com/zjcbit/middleware-operator-manager/tree/dbb7bb13106e806facdae9c81dfa55228eb82189)，注明来源和域名差异 |
| [JavaMail](https://kubeinfo.cn/posts/javamail发送邮件/) | `http://outofmemory.cn/code-snippet/1194/usage-javamail-send-neiqian-tupian-html-format-email` | 未找到可核验的原文副本。保留来源、标题和文章中的代码示例，移除失效的跳转 |

后续结果见[网站健康](https://kubeinfo.cn/toolbox-stats/?tab=health)。每周检查仍包含分享链接，第三方拒绝检查、临时连接故障和超时均保留在报告中。若需定位到具体文章，打开相应周检记录，下载 `weekly-audit` 中的 `link-review.csv`。详见[巡检说明](../scripts/site-audit.md)。
