"""Check published article images and related covers. Requires lxml, Pillow and requests."""

import argparse
import io
import re
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from functools import cache
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit

from lxml import html
from PIL import Image
import requests


def cover_url(article, src):
    """Return local cover paths or legacy hotlinks, skipping unrelated artwork."""
    url = urljoin(article, src)
    parts = urlsplit(url)
    if Path(parts.path).suffix.lower() not in (".jpg", ".jpeg", ".png", ".webp"):
        return None
    if parts.hostname in (None, "kubeinfo.cn") and parts.path.startswith("/img/covers/"):
        return parts.path
    if re.search(r"/smallersoup/jsDelivr-cdn[@/][^/]+/blog/article/covers/", parts.path, re.I):
        return url


def article_images(public):
    images = defaultdict(set)
    sources = set()
    missing_dimensions = defaultdict(set)
    covers = []
    references = 0
    for page in sorted(public.rglob("index.html")):
        article = "/" + page.parent.relative_to(public).as_posix() + "/"
        if not re.match(r"^/(?:en/)?(?:posts|ios|aigc)/", article):
            continue

        def address(src):
            return urljoin(article, src) if not src.startswith("//") else "https:" + src

        document = html.parse(str(page))
        for node in document.xpath(
            '//*[contains(concat(" ",normalize-space(@class)," ")," article-link--related ")]'
            '//*[contains(concat(" ",normalize-space(@class)," ")," thumbnail_card_related ")]//img'
        ):
            src = cover_url(article, node.get("src", ""))
            candidates = [item.split() for item in node.get("srcset", "").split(",")]
            if src or any(fields and cover_url(article, fields[0]) for fields in candidates):
                covers.append((article, src or "", dict(node.attrib), candidates))

        for node in document.xpath(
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
    return images, sources, references, missing_dimensions, covers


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
                return image.size, None
        return None, None
    except (OSError, ValueError, requests.RequestException, SyntaxError, Image.DecompressionBombError) as error:
        return None, str(error)


def check_covers(covers, public):
    variants = set()
    errors = []

    @cache
    def dimensions(url):
        if not url or not url.startswith("/img/covers/"):
            raise ValueError("封面未使用站内缩略图")
        variants.add(url)
        size, error = validate(url, public)
        if not size:
            raise ValueError(f"{url} {error or '无法读取像素尺寸'}")
        return size

    for article, src, attrs, candidates in covers:
        try:
            width, height = dimensions(src)
            if (attrs.get("width"), attrs.get("height")) != (str(width), str(height)):
                raise ValueError("宽高与默认图不符")
            if attrs.get("loading") != "lazy" or not attrs.get("sizes", "").strip():
                raise ValueError("缺少懒加载或 sizes")
            widths = set()
            for fields in candidates:
                if len(fields) != 2:
                    raise ValueError("缺少有效 srcset")
                actual, _ = dimensions(cover_url(article, fields[0]))
                if fields[1] != f"{actual}w" or actual in widths:
                    raise ValueError(f"候选宽度错误或重复 {fields[0]} {fields[1]}")
                widths.add(actual)
            if len(widths) < 2:
                raise ValueError("缺少不同宽度的候选图")
        except ValueError as error:
            errors.append(f"- [{article}](https://kubeinfo.cn{article}) <{src}> — {error}")
    return len(variants), errors


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("public", type=Path)
    parser.add_argument("--report", type=Path, required=True)
    args = parser.parse_args()
    images, sources, references, missing, covers = article_images(args.public)
    if not images:
        parser.error("no published article images found")
    details = []
    failures = 0
    with ThreadPoolExecutor(max_workers=8) as pool:
        for url, (_, error) in zip(images, pool.map(lambda url: validate(url, args.public), images)):
            if error:
                failures += 1
                details.extend([f"- <{url}> — {error}"] + [
                    f"  - [{article}](https://kubeinfo.cn{article})" for article in sorted(images[url])
                ])
    variant_count, cover_errors = check_covers(covers, args.public)
    lines = ["# 已发布文章图片检查", "",
             f"{references} 处图片引用涉及 {len(sources)} 个默认地址及 {len(images) - len(sources)} 个额外响应式地址。",
             f"检查 {len(images)} 个不同地址，解码或读取失败 {failures} 个，缺少有效宽高的默认地址 {len(missing)} 个。",
             f"另查相关文章封面 {len(covers)} 处，涉及 {variant_count} 个站内地址，异常 {len(cover_errors)} 处。"]
    print("\n".join(lines))
    if cover_errors:
        lines.extend(["", "## 相关文章封面异常", "", *cover_errors])
    if details:
        lines.extend(["", "## 无法读取或解码", "", *details])
    if missing:
        lines.extend(["", "## 尺寸缺失", ""])
        for url, articles in missing.items():
            lines.append(f"- <{url}>")
            lines.extend(f"  - [{article}](https://kubeinfo.cn{article})" for article in sorted(articles))
    args.report.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return bool(failures or missing or cover_errors)


if __name__ == "__main__":
    raise SystemExit(main())
