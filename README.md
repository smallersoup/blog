# blog

## 图片工具箱

工具入口为 `/tools/`，随博客一起通过 GitHub Pages 发布。仓库现有的 [部署流程](.github/workflows/deploy.yml) 会在推送到 `main` 后构建 Hugo 站点并发布。

本地运行 `hugo server`，打开 `http://localhost:1313/tools/`。工具内容在 `content/zh-cn/tools/`，静态资源在 `static/tools/`。

图片由浏览器解码、处理和导出。支持 JPG、PNG、WebP 单张图片，输入上限为 30 MB，处理上限为 2400 万像素。需求表单将标题和描述预填到本仓库的 GitHub Issues。访客登录并发布后，可以通过 Issues 查看和回复反馈。网站无需部署后端或数据库。
