"""Compare the deployed tools with a Hugo build. Requires requests and lxml."""

import argparse
import re
import time
from concurrent.futures import ThreadPoolExecutor
from itertools import chain
from pathlib import Path
from threading import local
from urllib.parse import urljoin, urlsplit

import requests
from lxml import etree, html

from health.summary import validate as validate_health

def require(condition, message):
    if not condition:
        raise ValueError(message)


def fetch(session, url):
    # Retry the entire GET, including body reads that happen outside urllib3's adapter.
    delays = (0, 1, 3)
    for attempt, delay in enumerate(delays, 1):
        if delay:
            time.sleep(delay)
        try:
            response = session.get(url, timeout=(8, 20), allow_redirects=False)
            if response.status_code not in (429, 500, 502, 503, 504) or attempt == len(delays):
                return response
        except (requests.Timeout, requests.ConnectionError, requests.exceptions.ChunkedEncodingError):
            if attempt == len(delays):
                raise


def cards(page):
    return {urlsplit(a.get("href")).path for a in page.find_class("tool-card") if a.get("href")}


def resources(page, path):
    # Check the assets referenced by the deployed HTML, including older cached fingerprints.
    for src in page.xpath('//script/@src | //link[@rel="stylesheet" or @rel="manifest"]/@href'):
        url = urlsplit(urljoin(path, src))
        if not url.netloc and url.path.startswith(("/tools/", "/toolbox-stats/")):
            yield url.geturl()
    if path == "/tools/":
        scripts = " ".join(page.xpath("//script/text()"))
        vitals = re.search(r"/js/vitals\.[a-f0-9]{64}\.js", scripts)
        require(vitals, "未引用 Web Vitals 脚本")
        yield vitals.group()


def check_page(page, path, expected):
    if path == "/toolbox-stats/":
        rules = page.xpath('//meta[@name="robots"]/@content')
        require(any("noindex" in rule.lower() for rule in rules), "看板缺少 noindex")
        require(page.xpath("//script[@src]"), "看板缺少脚本")
        require(page.xpath('//button[@data-tab="performance"]'), "看板缺少性能页")
        require(page.xpath('//button[@data-tab="health"]'), "看板缺少健康页")
        return
    canonical = expected.xpath('//link[@rel="canonical"]/@href')
    require(canonical and page.xpath('//link[@rel="canonical"]/@href') == canonical, "canonical 地址不匹配")
    tool = expected.xpath("//body/@data-tool")
    require(tool and page.xpath("//body/@data-tool") == tool, "工具标识不匹配")
    if expected.xpath("//script[@src]"):
        require(page.xpath("//script[@src]"), "缺少工具脚本")
    if path == "/tools/":
        require(page.xpath('//link[@rel="manifest"]/@href'), "缺少 PWA 清单")
    if path in ("/tools/", "/en/tools/"):
        missing = cards(expected) - cards(page)
        extra = cards(page) - cards(expected)
        require(not missing and not extra, f"缺少 {sorted(missing)}，多出 {sorted(extra)}")


def check_asset(response, path):
    mime = response.headers.get("Content-Type", "").lower()
    require(response.content.strip(), "资源为空")
    if path == "/toolbox-stats/health.json":
        validate_health(response.json())
    elif path == "/toolbox-stats/performance.json":
        data = response.json()
        require(isinstance(data, dict) and data.get("version") == 1, "性能历史格式异常")
        samples = data.get("samples")
        require(isinstance(samples, list) and all(isinstance(r, dict) for r in samples), "无效性能样本")
        for device in ("mobile", "desktop"):
            require(any(r.get("device") == device for r in samples), f"缺少 {device} 检测结果")
    elif urlsplit(path).path.endswith(".webmanifest"):
        manifest = response.json()
        require(isinstance(manifest, dict), "PWA 清单格式异常")
        require(manifest.get("scope") == manifest.get("start_url") == "/tools/", "PWA 启动页或作用域不匹配")
        require(manifest.get("icons"), "PWA 缺少图标")
    elif urlsplit(path).path.endswith(".js"):
        require("javascript" in mime or "ecmascript" in mime, f"脚本类型异常 {mime}")
    elif urlsplit(path).path.endswith(".css"):
        require("text/css" in mime, f"样式类型异常 {mime}")


def audit(public, base):
    hubs = ("/tools/", "/en/tools/")
    groups = {}
    for hub in hubs:
        links = cards(html.fromstring((public / hub.lstrip("/") / "index.html").read_bytes()))
        require(links and all(link.startswith(hub) for link in links), f"本地目录异常 {hub}")
        groups[hub] = links
    pages = sorted(set(chain(*groups.values())).union(hubs, ["/toolbox-stats/"]))
    thread = local()

    def probe(path):
        if not hasattr(thread, "session"):
            thread.session = requests.Session()
        try:
            response = fetch(thread.session, base.rstrip("/") + path)
            require(response.status_code == 200, f"HTTP {response.status_code}")
            if path.endswith("/"):
                expected = html.fromstring((public / path.lstrip("/") / "index.html").read_bytes())
                page = html.fromstring(response.content)
                check_page(page, path, expected)
                return set(resources(page, path)), None
            check_asset(response, path)
            return set(), None
        except (requests.RequestException, ValueError, OSError, SyntaxError, etree.ParserError) as error:
            return set(), str(error)

    assets = {"/tools/sw.js", "/toolbox-stats/performance.js?v=3", "/toolbox-stats/performance.json",
              "/toolbox-stats/health.js?v=2", "/toolbox-stats/health.json"}
    failures = []
    with ThreadPoolExecutor(max_workers=4) as pool:
        for paths in (pages, assets):
            # Snapshot the set before iterating. Asset URLs are deduplicated across pages.
            targets = sorted(paths)
            for path, (links, error) in zip(targets, pool.map(probe, targets)):
                assets.update(links)
                if error:
                    failures.append((path, error))
    lines = ["# 线上工具箱与看板检查", "",
             f"本地目录包含 {len(groups[hubs[0]])} 个中文工具和 {len(groups[hubs[1]])} 个英文工具。",
             f"检查 {len(pages)} 个页面及 {len(assets)} 个资源，失败 {len(failures)} 项。", ""]
    for path, error in failures:
        lines.append(f"- `{path}` — {error}")
    return "\n".join(lines), bool(failures)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("public", type=Path)
    parser.add_argument("--base", default="https://kubeinfo.cn")
    parser.add_argument("--report", type=Path, required=True)
    args = parser.parse_args()
    report, failed = audit(args.public, args.base)
    args.report.write_text(report + "\n", encoding="utf-8")
    print(report)
    raise SystemExit(failed)
