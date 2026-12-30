"""Collect production Lighthouse results. Publish only the 90-day JSON summary."""

import argparse
import json
import math
import os
import re
import subprocess
import sys
from datetime import datetime, timedelta
from pathlib import Path
from tempfile import NamedTemporaryFile
from zoneinfo import ZoneInfo

SHANGHAI = ZoneInfo("Asia/Shanghai")
SITE = "https://kubeinfo.cn"
PAGES = ("/", "/tools/", "/tools/latex/", "/tools/json/",
         "/posts/pod-pending/", "/posts/service-endpoints/")
DEVICES = ("mobile", "desktop")
VERSION = "12.8.2"
# Keep suggestions under our control. Audit titles and details may include URLs or DOM text.
TIPS = {
    "render-blocking-insight": "延后加载阻塞首屏渲染的样式或脚本",
    "image-delivery-insight": "按显示尺寸提供压缩图片",
    "lcp-discovery-insight": "在 HTML 中直接引用首屏大图并提高加载优先级",
    "cls-culprits-insight": "为延迟加载的内容预留空间",
    "unused-javascript": "按需加载首屏未用到的脚本",
    "unused-css-rules": "精简首屏未用到的样式",
    "bootup-time": "减少脚本解析和执行时间",
    "uses-text-compression": "为文本资源启用传输压缩",
    "cache-insight": "检查静态资源的缓存期限",
}
MEASUREMENTS = {
    "lcp": "largest-contentful-paint", "fcp": "first-contentful-paint",
    "tbt": "total-blocking-time", "cls": "cumulative-layout-shift",
}
SIZES = {"bytes": "total", "js": "script", "css": "stylesheet", "images": "image"}
ERRORS = (ValueError, KeyError, OSError, TypeError, AttributeError, OverflowError,
          subprocess.SubprocessError)
REVISION = re.compile(r"[0-9a-f]{40}")


def timestamp(value):
    instant = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if instant.tzinfo is None:
        raise ValueError("missing time zone")
    return instant.astimezone(SHANGHAI)


def validate(row):
    if set(row) - {"revision", "retried"} != {
        "date", "at", "path", "device", "score", "requests", "tips", *MEASUREMENTS, *SIZES
    }:
        raise ValueError("unexpected sample schema")
    if "revision" in row and not (isinstance(row["revision"], str) and REVISION.fullmatch(row["revision"])):
        raise ValueError("invalid release revision")
    if "retried" in row and row["retried"] is not True:
        raise ValueError("invalid retry marker")
    if row["path"] not in PAGES or row["device"] not in DEVICES:
        raise ValueError("unexpected measurement target")
    at = timestamp(row["at"])
    if at.date().isoformat() != row["date"] or row["at"] != at.isoformat(timespec="seconds"):
        raise ValueError("invalid sample timestamp")
    for key in ("score", "requests", *MEASUREMENTS, *SIZES):
        n = row[key]
        if type(n) not in (float, int) or not math.isfinite(n) or n < 0:
            raise ValueError("invalid " + key)
    if any(type(row[k]) is not int for k in ("score", "requests", *SIZES)):
        raise ValueError("non-integer score or resource totals")
    if row["score"] > 100 or not row["requests"] or not row["bytes"]:
        raise ValueError("invalid score or empty response")
    if row["images"] + row["js"] + row["css"] > row["bytes"]:
        raise ValueError("inconsistent transfer sizes")
    if not isinstance(row["tips"], list) or any(t not in TIPS.values() for t in row["tips"]):
        raise ValueError("unexpected audit suggestion")


class AssetFailure(ValueError):
    """A broken first-party asset can make a score misleadingly high or low."""


def asset_failures(network):
    failures = 0
    for item in network:
        url = item.get("url", "")
        if not url.startswith(SITE + "/"):
            continue
        # Failed requests may not have a resource type in a Lighthouse report.
        if item.get("resourceType") not in ("Script", "Stylesheet") and not (
            url.partition("?")[0].endswith((".css", ".js", ".mjs"))
        ):
            continue
        status = item.get("statusCode") or 0
        if (status < 200 or status >= 400 or item.get("finished") is False
                or item.get("mimeType") == "text/html"):
            failures += 1
    return failures


def extract(report, path, device):
    url = SITE + path
    if report.get("runtimeError") or report["lighthouseVersion"] != VERSION:
        raise ValueError("failed or incompatible Lighthouse run")
    if report["configSettings"]["formFactor"] != device or any(
        report[key] != url for key in ("requestedUrl", "finalDisplayedUrl", "mainDocumentUrl")
    ):
        raise ValueError("wrong device, page or redirect")
    audits = report["audits"]
    network = audits["network-requests"]["details"]["items"]
    if not any(item.get("url") == url and item.get("resourceType") == "Document"
               and item.get("statusCode") == 200 for item in network):
        raise ValueError("no successful document response")
    failures = asset_failures(network)
    if failures:
        raise AssetFailure(f"站内脚本和样式请求失败 {failures} 次")
    sizes = {item["resourceType"]: item for item in audits["resource-summary"]["details"]["items"]}
    at = timestamp(report["fetchTime"])
    score = report["categories"]["performance"]["score"]
    if type(score) not in (float, int) or not 0 <= score <= 1:
        raise ValueError("missing performance score")
    row = {
        "date": at.date().isoformat(), "at": at.isoformat(timespec="seconds"),
        "path": path, "device": device, "score": round(score * 100),
        "requests": sizes["total"]["requestCount"],
        **{key: sizes[kind]["transferSize"] for key, kind in SIZES.items()},
        **{key: audits[audit]["numericValue"] for key, audit in MEASUREMENTS.items()},
        "tips": [tip for key, tip in TIPS.items() if audits.get(key, {}).get("score") in (0, 0.5)][:3],
    }
    validate(row)
    for key in MEASUREMENTS:
        row[key] = round(row[key], 4) if key == "cls" else round(row[key])
    return row


def read_history(output):
    if not output.exists():
        return []
    history = json.loads(output.read_text(encoding="utf-8"))
    if history["version"] != 1 or not isinstance(history["samples"], list):
        raise ValueError("unexpected history format")
    for row in history["samples"]:
        validate(row)
    return history["samples"]


def save_history(output, samples, today):
    first_day = (today - timedelta(days=89)).isoformat()
    merged = {}
    for row in samples:
        if first_day <= row["date"] <= today.isoformat():
            key = row["at"], row["path"], row["device"]
            # A legacy copy in the static seed may lack the release metadata.
            merged[key] = {**merged.get(key, {}), **row}
    payload = {"version": 1, "samples": [merged[key] for key in sorted(merged)]}
    output.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(mode="w", dir=output.parent, encoding="utf-8", delete=False) as tmp:
        json.dump(payload, tmp, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
        tmp.write("\n")
    os.replace(tmp.name, output)


def diagnostic_summary(report, row):
    """Use fixed labels in Actions. Do not publish request URLs, DOM text or raw traces."""
    audits = report["audits"]
    notes = [f"TBT {row['tbt']} ms", f"CLS {row['cls']}"]
    chrome = re.search(r"Chrome/([0-9]{1,4})\.", report.get("environment", {}).get("hostUserAgent", ""))
    if chrome:
        notes.append("Chrome " + chrome[1])
    requests = audits["network-requests"]["details"]["items"]
    failures = asset_failures(requests)
    notes.append(f"站内脚本和样式请求失败 {failures} 次")
    tasks = audits.get("long-tasks", {}).get("details", {}).get("items", [])
    if tasks:
        longest = max(tasks, key=lambda task: task.get("duration", 0))
        url = longest.get("url", "")
        if url == SITE + row["path"]:
            source = "页面文档"
        elif url.startswith(SITE + "/"):
            source = "站内资源"
        elif url.startswith(("https://", "http://")):
            source = "第三方资源"
        else:
            source = "来源未知"
        notes.append(f"最长任务 {round(longest['duration'])} ms（{source}）")
    shifts = audits.get("layout-shifts", {}).get("details", {}).get("items", [])
    if shifts:
        largest = max(shifts, key=lambda shift: shift.get("score", 0))
        selector = largest.get("node", {}).get("selector", "")
        regions = {
            ".guide": "说明区", ".site-header": "顶部导航", ".tool-tabs": "同类工具",
            ".page-heading": "工具标题", "#utility": "工具表单", "#tex-": "公式工作区",
            ".tex-": "公式工作区", ".simple-home": "首页介绍", ".article-content": "文章正文",
        }
        region = next((label for key, label in regions.items() if key in selector), "其他区域")
        notes.append(f"最大位移涉及{region}（{largest.get('score', 0):.4f}）")
    return " · ".join(notes)


def measure(path, device, reports, reuse):
    name = path.strip("/").replace("/", "-") or "home"
    file = reports / f"lh-{device}-{name}.json"
    if not reuse:
        command = ["npx", "--yes", "lighthouse@" + VERSION, SITE + path,
                   "--only-categories=performance", "--chrome-flags=--headless --no-sandbox",
                   "--output=json", f"--output-path={file.resolve()}", "--quiet"]
        if device == "desktop":
            command.append("--preset=desktop")
        subprocess.run(command, check=True, timeout=150)
    report = json.loads(file.read_text(encoding="utf-8"))
    row = extract(report, path, device)
    age = (datetime.now(SHANGHAI).date() - timestamp(row["at"]).date()).days
    if not 0 <= age <= (89 if reuse else 1):
        raise ValueError("unexpected report date")
    try:
        notes = diagnostic_summary(report, row)
    except ERRORS:
        notes = "缺少可用的诊断信息"
    print(f"{device} {path} {row['score']}/100 · {notes}", flush=True)
    return row


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True, help="Public summary JSON")
    parser.add_argument("--reports", type=Path, required=True, help="Private raw report directory")
    parser.add_argument("--page", choices=PAGES, action="append")
    parser.add_argument("--device", choices=DEVICES)
    parser.add_argument("--revision", help="Verified release.txt commit for this production run")
    parser.add_argument("--from-reports", action="store_true", help="Reuse saved production reports")
    args = parser.parse_args(argv)
    if args.revision is not None and not REVISION.fullmatch(args.revision):
        parser.error("invalid revision")
    try:
        previous = read_history(args.output)
        args.reports.mkdir(parents=True, exist_ok=True)
    except ERRORS as exc:
        print(f"Cannot read history or create reports directory ({type(exc).__name__})", file=sys.stderr)
        return 1
    successes = []
    failed = False
    for path in dict.fromkeys(args.page or PAGES):
        for device in ([args.device] if args.device else DEVICES):
            # Saved reports describe one fixed run. Only a live capture can be retried.
            for attempt in range(2):
                try:
                    row = measure(path, device, args.reports, args.from_reports)
                except ERRORS as exc:
                    reason = str(exc) if isinstance(exc, AssetFailure) else type(exc).__name__
                    if not attempt and not args.from_reports:
                        print(f"{device} {path} 检测异常（{reason}），自动复测一次", flush=True)
                        continue
                    print(f"{device} {path} 检测失败（{reason}），保留原有记录", flush=True)
                    failed = True
                    break
                if args.revision:
                    row["revision"] = args.revision
                if attempt:
                    row["retried"] = True
                    print(f"{device} {path} 复测通过，已采用复测结果", flush=True)
                successes.append(row)
                break
    if successes:
        save_history(args.output, previous + successes, datetime.now(SHANGHAI).date())
    return int(failed)


if __name__ == "__main__":
    sys.exit(main())
