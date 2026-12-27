# blog

## 在线工具箱

工具箱入口为 `/tools/`，随博客一起通过 GitHub Pages 发布。[部署流程](.github/workflows/deploy.yml)会在推送到 `main` 后构建 Hugo 站点并发布。

本地运行 `hugo server`，打开 `http://localhost:1313/tools/`。页面内容在 `content/zh-cn/tools/`，界面模板在 `layouts/partials/toolbox/`，前端逻辑和依赖在 `static/tools/`。

- 图片工具接收选取、拖放或粘贴的 JPG、PNG、WebP 文件。普通图片操作最多支持 30 MB 和 2400 万像素。系统剪贴板的按钮依赖浏览器授权，可用 `Ctrl+V` 或 `⌘V` 直接粘贴截图。
- 文本对比支持直接输入、拖入文件和切换字符编码。支持并排和统一视图、忽略规则、差异定位、逐块合并及补丁导出。三方合并使用同一共同原稿，重叠修改可以逐项处理。
- 文件夹对比可递归读取浏览器返回的本地文件，按路径匹配，导出 JSON 报告或重新打包为 ZIP。二进制对比按偏移比较字节，图片对比按左上角对齐像素。
- 反馈表单接收新工具建议、功能改进和使用问题。进入某个工具页的反馈入口会预选该工具，反馈分类和内容会一起进入 GitHub Issue 草稿。反馈页提供待处理和全部工具箱反馈的筛选入口。

工具通过浏览器处理输入。部署不需要 Node.js、后端或数据库。修改第三方依赖时运行 `npm ci --prefix scripts/toolbox` 和 `npm run build --prefix scripts/toolbox`，然后提交更新后的浏览器打包文件及 [第三方许可证](static/tools/vendor/LICENSES.txt)。
