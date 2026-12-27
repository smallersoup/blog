"""Build a flat text sitemap using only pages listed by the site's sitemap index."""
from pathlib import Path
import sys
from urllib.parse import unquote, urlsplit
from xml.etree import ElementTree

NS = "{http://www.sitemaps.org/schemas/sitemap/0.9}"


def local_path(root, url):
    parts = urlsplit(url)
    if (parts.scheme != "https" or parts.netloc != "kubeinfo.cn" or parts.query
            or parts.fragment or any(ch.isspace() for ch in url)):
        raise ValueError(f"Expected a canonical kubeinfo.cn URL: {url!r}")
    path = (root / unquote(parts.path).lstrip("/")).resolve()
    if not path.is_relative_to(root):
        raise ValueError(f"Path outside site: {url}")
    return path


def build(root):
    root = root.resolve()
    index = ElementTree.parse(root / "sitemap.xml")
    urls = []
    for sitemap in index.findall(f"{NS}sitemap/{NS}loc"):
        document = ElementTree.parse(local_path(root, sitemap.text))
        for link in document.findall(f"{NS}url/{NS}loc"):
            path = local_path(root, link.text)
            if not (path / "index.html").is_file():
                raise ValueError(f"Missing page: {link.text}")
            urls.append(link.text)
    if not urls or len(urls) > 50_000 or len(set(urls)) != len(urls):
        raise ValueError("Expected 1–50,000 unique URLs")
    data = "".join(url + "\n" for url in sorted(urls)).encode("utf-8")
    if len(data) >= 10 * 1024 * 1024:
        raise ValueError("Text sitemap must be smaller than 10 MiB")
    (root / "baidu-sitemap.txt").write_bytes(data)
    print(f"baidu-sitemap.txt: {len(urls)} URLs, {len(data)} bytes")


if __name__ == "__main__":
    build(Path(sys.argv[1] if len(sys.argv) > 1 else "public"))
