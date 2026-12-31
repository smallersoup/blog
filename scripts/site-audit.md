# 站点巡检与性能监控

各工作流均可在 GitHub Actions 手动运行。[网站健康](https://kubeinfo.cn/toolbox-stats/?tab=health)显示各项最近一次巡检，点击“查看记录”进入对应的工作流。主站发布、周检和每日性能检测在 gh-pages 分支排队写入，避免同时覆盖看板数据。

| 工作流 | 北京时间 | 检查内容 |
|---|---|---|
| Daily Lighthouse | 每天 05:17 及主站发布成功后 | 6 页双端性能检测、汇总和看板历史更新 |
| github pages | 主分支发布时 | SEO、内链、图片解码与尺寸，保留上一次线上验收和链接检查结果 |
| Weekly site audit | 每周一 10:25 及主站发布成功后 | 发布后核对上线版本、线上工具目录和详情页、看板 noindex、PWA 文件。周检另查 SEO、内链、Lighthouse、文章链接 |
| Check published article images | 每周一 11:17 | 构建后文章中默认图片与响应式候选图能否解码，以及宽高属性是否有效 |

周检失败会使对应的 GitHub Actions 运行标红。发布时图片检查失败会在看板显示，允许主站继续发布，避免外站限流阻断发布。SEO、内链和 Playwright 仍须通过。通知由仓库及账号的 GitHub Actions 通知设置决定，不会向外部服务发消息。周检附件保留 30 天，每日检测汇总附件保留 7 天。构建失败时可能没有可保存的附件，请查看出错步骤的日志。

## 看板口径

- 网站健康独立读取同站的 `health.json` 与 `performance.json`，不依赖 Umami，不套用日期筛选。前者只发布状态、检查时间、提交版本、运行编号及固定计数，详细链接与错误保留在任务报告。发布后验收在检查前后核对线上版本。未完成的检查可能保留上一轮结果，页面列出对应版本，超过 8 天提示过期。运行 `python3 -B -m unittest discover -s scripts/health` 可验证解析、合并及异常数据处理。
- 每页每设备单独比较最近两次不同时间的成功检测。评分低于 90、LCP 超过 2500 毫秒、CLS 超过 0.1 或 TBT 超过 200 毫秒，且同一指标连续两次未达标时，列出两次值和进入对应设备趋势的链接。最近一次记录超过两天，或只有一次结果时，单独显示覆盖缺口。两次检测可能在同一天，不能视为全天表现。
- 文章分析用同一次 Umami 查询覆盖 posts、ios、aigc 和相应英文路径，包含栏目页。单页使用选定的完整路径。互动频次按同一范围内每 100 次浏览触发的事件数计算，重复操作计入。到达正文末尾不能证明已阅读全文。对照期采用相同筛选，搜索无匹配率的变化以百分点显示。缺失或截断的事件数据不推算为零。

## 结果解读

- `weekly-audit` 的 `live.md` 使用本次 Hugo 产物作为中英文工具目录的基准，核对线上各页标识和 canonical 地址。读取线上 HTML 引用的同站脚本、样式、PWA 清单和服务工作线程，检查响应。不会自动运行工具或发送统计事件。站点发布中可能出现短暂的目录差异。
- `performance.md` 汇总每个页面的一次 Lighthouse 移动端模拟。未生成有效测量报告会导致检查失败，单次低分不触发失败。上传的 `lh-*.json` 可用于跨周比较。Lighthouse 的 TBT 无法替代真实访问中的 INP。
- `article-image-check` 按图片列出引用文章。本地资源从 Hugo 发布目录读取，外部资源通过 HTTP 读取。这个检查不能判断已部署 CDN 节点是否仍缓存旧图。
- `links.md` 保留 Lychee 的原始报告。汇总和明细计数吻合时，附件中的 `link-review.csv` 按分类、状态、目标地址和引用页面合并重复行，保留出现次数。看板单列 404/410、Reddit 分享按钮 403、其他 403、超时和其他异常。403 表示本次检查受到限制，不能据此断定原文已被删除。历史处理见[引用复核清单](../reports/article-links.md)。

## 本地复验

可在已安装 Hugo 和 Python 3.12 的环境执行下列命令。线上验收需要能够访问 kubeinfo.cn。若在本地启动临时 HTTP 服务，可为最后一条命令增加 `--base http://127.0.0.1:端口`。

```sh
python3 -m pip install requests lxml pillow
hugo --minify
python3 scripts/check-adsense-pages.py public
python3 scripts/check-article-images.py public --report /tmp/article-image-check.md
python3 scripts/check-live-site.py public --report /tmp/live.md
```

## 网站性能

打开[网站性能](https://kubeinfo.cn/toolbox-stats/?tab=performance)可按日期和页面查看。沿用独立公开看板和 noindex，不加入全站导航。

- 实际访问体验使用本地打包的 web-vitals 5.1.0，通过原有 Umami 发送 LCP、INP、CLS、FCP、TTFB 的分级事件。每个指标在一次页面生命周期内最多记录一次正式分级，往返缓存恢复会重新测量。只显示各等级次数和良好占比，无法推算精确耗时或第 75 百分位。未发生交互、浏览器不支持、拦截统计或提前离开均可能没有对应样本。自动化访问与其他访问使用相同逻辑。
- 页面隐藏时发出的请求可能在导航过程中丢失。浏览器报告首次内容绘制后，页面连续可见 10 秒时，额外记录 CLS 和 INP 的快照，每项最多一次。若此后才有有效交互，约 1 秒后记录 INP，提前隐藏取消快照。没有有效观测的指标不推算等级。看板按指标优先使用 `vital-*` 正式分级，仅在该指标缺少正式样本时显示 `snapshot-*`，并标注“页面内快照”。两类样本分别统计。
- Lighthouse 12.8.2 在生产域名测量博客首页、工具箱、JSON、LaTeX、Pod Pending 和 Service Endpoints。页面按主要内容加载耗时从慢到快排列。选择页面可查看评分趋势、请求数、传输体积和建议。每日柱形展示当天最后一条成功记录，点击或用方向键切换日期。在“检测时间”中可选择同一天的任意一轮，查看对应指标、建议和版本链接。与所选时间范围内上一次检测相比，评分下降至少 10 分或传输量同时增长至少 20% 和 30 KiB 时，在该页面详情提示复测。单次低分不触发自动复测，也不阻止发布。
- 主分支保留初始汇总与从发布分支找回的历史记录。每次发布把它与 gh-pages 上的历史合并。每天与发布成功后再次测量，只更新 gh-pages 的 `toolbox-stats/performance.json`。两处写入共用并发锁，按北京时间保留 90 个自然日，以北京时间精确到秒的检测时刻、页面和设备去重。每次检测前后核对 `release.txt` 并关联版本，检测中版本变化则拒绝写入该批次。站内脚本或样式请求失败、文档异常或采集错误时，该页该设备自动复测一次。重试成功的记录标注“自动复测通过”。部分采集失败会保留已有数据并将任务标红，全部失败不写入。原始报告只在采集任务的临时目录中。
- 修改监控范围或建议用语时应同步兼容历史记录的校验规则。复验归档逻辑可运行 `python3 -B -m unittest discover -s scripts/performance`。单独重测线上页面可用 `python3 scripts/performance/measure.py --page /tools/ --device mobile --reports /tmp/lighthouse --output /tmp/performance.json`。

每日检测的 GitHub Actions 运行摘要还会标出 TBT、CLS、最长任务的时长与来源类别，以及最大布局位移涉及的页面区域。最长任务可能在首次绘制前发生，不能直接将其时长计入 TBT。发生位移的元素也可能是被上方内容推开的，需要结合页面复现定位原因。摘要不输出请求地址、DOM 原文或用户输入。
