"""Check image bodies in published Hugo articles. Requires lxml, Pillow and requests."""

import argparse
import io
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit

from lxml import html
from PIL import Image
import requests


def article_images(public):
    images = defaultdict(set)
    for page in sorted(public.rglob("index.html")):
        article = "/" + page.parent.relative_to(public).as_posix() + "/"
        if "/posts/" not in article:
            continue
        for src in html.parse(str(page)).xpath(
            '//*[contains(concat(" ",normalize-space(@class)," ")," article-content ")]//img/@src'
        ):
            images[urljoin(article, src) if not src.startswith("//") else "https:" + src].add(article)
    return images


def validate(url, public):
    try:
        parts = urlsplit(url)
        if parts.scheme in ("http", "https"):
            response = requests.get(url, timeout=(8, 20))
            response.raise_for_status()
            raw = response.content
        else:
            raw = (public / unquote(parts.path).lstrip("/")).read_bytes()
        if raw.lstrip().startswith((b"<svg", b"<?xml")):
            from lxml import etree
            if etree.QName(etree.fromstring(raw)).localname != "svg":
                raise ValueError("unexpected XML document")
        else:
            with Image.open(io.BytesIO(raw)) as image:
                image.load()
        return None
    except (OSError, ValueError, requests.RequestException, SyntaxError) as error:
        return str(error)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("public", type=Path)
    parser.add_argument("--report", type=Path, required=True)
    args = parser.parse_args()
    images = article_images(args.public)
    if not images:
        parser.error("no published article images found")
    lines = ["# 已发布文章图片检查", ""]
    failures = 0
    with ThreadPoolExecutor(max_workers=8) as pool:
        for url, error in zip(images, pool.map(lambda url: validate(url, args.public), images)):
            if error:
                failures += 1
                lines.extend([f"- <{url}> — {error}"] + [
                    f"  - [{article}](https://kubeinfo.cn{article})" for article in sorted(images[url])
                ])
    lines.append(f"\n检查 {len(images)} 个不同地址，失败 {failures} 个。")
    args.report.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(lines[-1])
    return bool(failures)


if __name__ == "__main__":
    raise SystemExit(main())
