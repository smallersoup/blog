"""Check image bodies in published Hugo articles. Requires lxml, Pillow and requests."""

import argparse
import io
import re
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit

from lxml import html
from PIL import Image
import requests


def article_images(public):
    images = defaultdict(set)
    sources = set()
    missing_dimensions = defaultdict(set)
    references = 0
    for page in sorted(public.rglob("index.html")):
        article = "/" + page.parent.relative_to(public).as_posix() + "/"
        if not re.match(r"^/(?:en/)?(?:posts|ios|aigc)/", article):
            continue

        def address(src):
            return urljoin(article, src) if not src.startswith("//") else "https:" + src

        for node in html.parse(str(page)).xpath(
            '//*[contains(concat(" ",normalize-space(@class)," ")," article-content ")]'
            '//*[self::img or (self::source and parent::picture)]'
        ):
            if node.tag == "img":
                src = address(node.get("src", ""))
                sources.add(src)
                images[src].add(article)
                references += 1
                if not all(re.fullmatch(r"[1-9]\d*", node.get(k, "")) for k in ("width", "height")):
                    missing_dimensions[src].add(article)
            # Hugo emits width or pixel density descriptors after each candidate.
            for candidate in re.split(r",\s+|(?<=[\dxw]),(?=/)", node.get("srcset", "").strip()):
                if candidate:
                    images[address(candidate.split()[0])].add(article)
    return images, sources, references, missing_dimensions


def validate(url, public):
    try:
        parts = urlsplit(url)
        if parts.scheme in ("http", "https"):
            response = requests.get(url, timeout=(8, 20))
            response.raise_for_status()
            raw = response.content
        else:
            path = (public / unquote(parts.path).lstrip("/")).resolve()
            if not path.is_relative_to(public.resolve()):
                raise ValueError("image path outside public directory")
            raw = path.read_bytes()
        if raw.lstrip().startswith((b"<svg", b"<?xml")):
            from lxml import etree
            parser = etree.XMLParser(resolve_entities=False, no_network=True)
            if etree.QName(etree.fromstring(raw, parser)).localname != "svg":
                raise ValueError("unexpected XML document")
        else:
            with Image.open(io.BytesIO(raw)) as image:
                image.load()
        return None
    except (OSError, ValueError, requests.RequestException, SyntaxError, Image.DecompressionBombError) as error:
        return str(error)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("public", type=Path)
    parser.add_argument("--report", type=Path, required=True)
    args = parser.parse_args()
    images, sources, references, missing = article_images(args.public)
    if not images:
        parser.error("no published article images found")
    details = []
    failures = 0
    with ThreadPoolExecutor(max_workers=8) as pool:
        for url, error in zip(images, pool.map(lambda url: validate(url, args.public), images)):
            if error:
                failures += 1
                details.extend([f"- <{url}> — {error}"] + [
                    f"  - [{article}](https://kubeinfo.cn{article})" for article in sorted(images[url])
                ])
    lines = ["# 已发布文章图片检查", "",
             f"{references} 处图片引用涉及 {len(sources)} 个默认地址及 {len(images) - len(sources)} 个额外响应式地址。",
             f"检查 {len(images)} 个不同地址，解码或读取失败 {failures} 个，缺少有效宽高的默认地址 {len(missing)} 个。"]
    print("\n".join(lines))
    if details:
        lines.extend(["", "## 无法读取或解码", "", *details])
    if missing:
        lines.extend(["", "## 尺寸缺失", ""])
        for url, articles in missing.items():
            lines.append(f"- <{url}>")
            lines.extend(f"  - [{article}](https://kubeinfo.cn{article})" for article in sorted(articles))
    args.report.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return bool(failures or missing)


if __name__ == "__main__":
    raise SystemExit(main())
