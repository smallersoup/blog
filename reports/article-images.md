# 已发布文章图片核验 · 2026-12-28

从 Hugo 渲染的文章正文提取图片，覆盖 71 篇文章中的 534 处引用、504 个不同外链。代码示例里的图片标签不计入正文图片。

| 来源 | 原地址数 | 处理结果 |
| --- | ---: | --- |
| 自有 jsDelivr-cdn 仓库 | 465 | 全部从仓库原件恢复到本站，按文件内容去重后共 458 个文件 |
| 黑客派图片服务 | 25 | 25 张原件转存自有 CDN 仓库，博客使用本地副本 |
| 博客园 | 9 | 原件转存自有 CDN 仓库，博客使用本地副本 |
| 简书 | 5 | 原件转存自有 CDN 仓库，博客使用本地副本 |

497 个本地文件包含 407 个 WebP、51 个 PNG、33 个 JPEG 和 6 个动画 GIF。仅在 WebP 至少节省 7% 时采用转换结果。GIF 直接复制原件。465 个原地址对应的源文件合计 87,160,262 字节，本地去重后占用 26,422,559 字节。另外 39 张第三方原件共 4,076,957 字节，按来源归档到 [smallersoup/jsDelivr-cdn](https://github.com/smallersoup/jsDelivr-cdn/tree/13bbb30c9f81ee0e096fb2f24fbe36f4bc00f3dd/blog/article/external-images)。对应的博客副本合计 2,859,660 字节。各图片的尺寸、原地址、本地路径及第三方原件的 CDN 仓库路径记录在 `data/articleImages.json`。

## 无法恢复的图片及对应文章

本次未发现。对最终构建中的 497 个不同图片地址（全部在本站）读取并解码，失败 0 个。534 处正文图片均具备懒加载和宽高属性。

## 后续检查

GitHub Actions 每周一 03:17 UTC 检查构建后的文章图片，也支持手动运行。失败地址及引用文章随工作流产物 `article-image-check` 保存。可在安装 lxml、Pillow 和 requests 后本地复验。

```sh
hugo --minify
python3 scripts/check-article-images.py public --report article-image-check.md
```
