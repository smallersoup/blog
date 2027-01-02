# blog

## 中英文入口

博客和工具箱的顶栏可以直接切换中英文。英文文章目录为 `/en/posts/`，英文工具箱为 `/en/tools/`。没有译文时，顶栏的「EN posts」或「EN tools」会打开对应的英文目录。

文章的中文原文放在 `content/zh-cn/posts/`，译文放在 `content/en/posts/`。两边使用相同的相对路径时，Hugo 会自动配对。文件名不同时，在两份文章的开头添加相同的 `translationKey`，例如 `translationKey: go-sync-once`，原文网址可以保持不变。

## 文章图片

把原图上传到 `smallersoup/jsDelivr-cdn` 仓库的 `main` 分支，正文使用普通 Markdown 图片语法。新图无需登记到 `data/articleImages.json`，也无需把图片提交到博客源码仓库。

```markdown
![Mira 工作台](https://cdn.jsdelivr.net/gh/smallersoup/jsDelivr-cdn@main/blog/article/mira-intro/01-desktop-workbench-session.png)
```

Hugo 在构建时取回 JPG、JPEG、PNG、WebP 和 GIF。新增的静态图片通过站内 WebP 提供，按原图尺寸生成宽度为 400、800 和 1280 像素的候选图，不放大小图。GIF 保留原文件。历史图片沿用已发布的网址和格式，旧映射表也保留了第三方图片在图床的归档位置。其他网站的新增外链按原地址展示。

正文和封面共用取图逻辑。GitHub Actions 在构建前批量读取历史原图和封面，存入 Git 忽略的 `assets/jsDelivr-cdn/`。本地可按相同目录结构缓存原图，更新同名原图时需同步刷新本地副本。缓存未命中时 Hugo 会尝试 GitHub Raw、jsDelivr 和 GitHub API。图床图片获取失败会中止构建。生成的正文图片位于 `public/article-images/`，发布时随站点写入 `gh-pages`。

## 在线工具箱

工具箱入口为 `/tools/`，随博客一起通过 GitHub Pages 发布。[部署流程](.github/workflows/deploy.yml)会在推送到 `main` 后构建 Hugo 站点并发布。

本地运行 `hugo server`，打开 `http://localhost:1313/tools/`。中英文页面内容分别在 `content/zh-cn/tools/` 和 `content/en/tools/`，界面模板在 `layouts/partials/toolbox/`，前端逻辑和依赖在 `static/tools/`。

- 顶栏的太阳和月亮按钮可切换浅色和深色主题。工具箱与博客共用浏览器本地的 `appearance` 偏好，未选择时采用博客的默认主题。
- 所有中英文工具页都支持页内全屏。点击「全屏」让工作区铺满浏览器窗口，点击「退出全屏」或按 `Esc` 返回。切换时保留输入、已选文件和结果。手机上部分文本工具还可用「放大输入框」单独编辑草稿。
- 图片工具接收选取、拖放或粘贴的 JPG、PNG、WebP 文件。普通图片操作最多支持 30 MB 和 2400 万像素。系统剪贴板的按钮依赖浏览器授权，可用 `Ctrl+V` 或 `⌘V` 直接粘贴截图。
- [LaTeX 公式编辑器](https://kubeinfo.cn/tools/latex/) 使用 CodeMirror 与本地 MathJax 4 Worker 实时预览，Markdown 也可渲染行内和独立公式。公式与文档均在浏览器内处理。文档模式点击编译后才会加载 SwiftLaTeX、[TeX Live 宏包](static/tools/tex-engine/PACKAGES.txt)及 PDF.js。编译使用单个 .tex 文件，不含中文字体。重新生成编译器资源需 Python 3、Node.js 和 curl。运行 `python3 scripts/toolbox/tex-engine/build.py`，具体来源与许可见 [NOTICE](static/tools/tex-engine/NOTICE.txt)。
- 文本对比支持直接输入、拖入文件和切换字符编码。支持并排和统一视图、忽略规则、差异定位、逐块合并及补丁导出。三方合并使用同一共同原稿，重叠修改可以逐项处理。
- 文件夹对比可递归读取浏览器返回的本地文件，按路径匹配，导出 JSON 报告或重新打包为 ZIP。二进制对比按偏移比较字节，图片对比按左上角对齐像素。
- 反馈入口使用飞书匿名表单。工具名称、工具地址和反馈类型通过预填参数传递，标题、详情和可选联系方式直接在飞书填写。GitHub Issues 仅用于公开讨论。更换表单时请更新 `config/_default/params.toml` 的 `toolboxFeedbackURL`，使用公开填写链接并核对匿名权限，勿填写多维表格管理地址。

工具通过浏览器处理输入。静态站点运行时不依赖 Node.js、后端或数据库。修改第三方依赖时运行 `npm ci --prefix scripts/toolbox` 和 `npm run build --prefix scripts/toolbox`，然后提交更新后的浏览器打包文件及 [第三方许可证](static/tools/vendor/LICENSES.txt)。

## 工具箱统计与文章互链

工具箱仅在生产域名加载 Umami。按 `/tools/` 路径查看页面访问。自定义事件的参数只有工具标识 `tool`，目录页记为 `catalog`。工具搜索每次打开菜单并输入非空内容时记一次 `tool-search`。通用表单、图片和表格转换成功时记 `tool-convert`，复制成功记 `tool-copy`，发起下载记 `tool-download`。新增收藏记为 `tool-favorite`，以被收藏工具为标识。下载事件不能确认文件已保存。请勿把输入、文件名或输出内容传给统计服务。

工具页可用 `seoTitle` 单独设置搜索和分享标题，`title` 仍用于页面主标题，`card` 用于目录短介绍。在已发布的中文文章正文中使用 `[JSON 格式化](/tools/json/)` 这样的站内链接，构建时会自动在对应工具页列出相关文章。英文文章使用 `[JSON formatter](/en/tools/json/)`。请使用带末尾斜线的路径。

## Cloudflare HTML 缓存

主站的 Cache Rule `kubeinfo.cn - public HTML (origin TTL)` 只处理无查询参数、路径以斜线结尾的 GET 和 HEAD 请求，范围为首页及 `/posts/`、`/tools/`、`/categories/`、`/tags/`、`/en/`。边缘缓存遵循源站 Cache-Control，未提供时跳过。浏览器遵循源站有效期。GitHub Pages 当前返回 `max-age=600`，更新后各节点可能暂时返回旧版。可连续请求同一网址，检查响应头中的 `CF-Ray` 节点和 `CF-Cache-Status`。需要立即更新时可在 Cloudflare 按 URL 清除对应页面缓存。

## 发布前检查

GitHub Actions 会检查站点地图中的页面、站内链接和工具说明，再用 Chromium、Firefox 和 WebKit 运行工具测试。测试依赖只在构建环境使用。可在仓库根目录执行以下命令复现。

```sh
hugo --gc --minify
python3 scripts/check-adsense-pages.py public
python3 scripts/baidu-sitemap.py public
cd scripts/toolbox/tests
npm ci
npx playwright install chromium firefox webkit
npm test
```

新增工具时，请在两个语言目录使用同名文件和相同的 `tool`、`engine`、`category`、`weight` 字段，补充各自的使用示例。界面文案沿用模板的 `cond $en` 和 `static/tools/locale.js` 的 `t(中文, 英文)`。请在 `toolbox.spec.js` 中添加输入和预期结果。手机布局检查使用 360 像素宽的浏览器视口。剪贴板测试通过模拟粘贴事件触发，不会读取系统剪贴板。

## 百度抓取与提交

Cloudflare 将主站 `kubeinfo.cn/robots.txt` 内部改写为 `/robots-search.txt`。线上规则来自 `static/robots-search.txt`。调整爬虫策略时需同步检查此文件，避免改变其他爬虫的限制。

每次发布从 Hugo 的站点地图索引生成 [百度文本 Sitemap](https://kubeinfo.cn/baidu-sitemap.txt)。同一地址随站点更新，生成文件不代表百度已接收或收录。可在[百度搜索资源平台](https://ziyuan.baidu.com/linksubmit/index)的普通收录页面提交该地址并查看处理结果。

## 工具箱访问分析

用浏览器打开 https://kubeinfo.cn/toolbox-stats/ 或本地文件 `static/toolbox-stats/index.html`，联网读取站点菜单中公开的 Umami 统计数据。分享概览接口由 Umami Cloud 提供，接口或权限变更会影响读取。

全部范围包括工具箱首页和反馈页。排行按 Umami 路径访客数统计。同一人访问多个页面会出现在多行。操作次数按发生页面归属，首页收藏计在首页。转换事件只覆盖已接入成功回调的功能，未接入的工具不能据此判断使用量。操作次数可重复累计，不能用它除以访客数推断转化率。
