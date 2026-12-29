"""Collect production Lighthouse results. Publish only the 90-day JSON summary."""

import argparse
import json
import math
import os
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


def timestamp(value):
    instant = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if instant.tzinfo is None:
        raise ValueError("missing time zone")
    return instant.astimezone(SHANGHAI)


def validate(row):
    if set(row) != {"date", "at", "path", "device", "score", "requests", "tips",
                    *MEASUREMENTS, *SIZES}:
        raise ValueError("unexpected sample schema")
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
    if not any(item["url"] == url and item["resourceType"] == "Document"
               and item["statusCode"] == 200 for item in network):
        raise ValueError("no successful document response")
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
    for row in sorted(samples, key=lambda r: r["at"]):
        if first_day <= row["date"] <= today.isoformat():
            merged[row["date"], row["path"], row["device"]] = row
    payload = {"version": 1, "samples": [merged[key] for key in sorted(merged)]}
    output.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(mode="w", dir=output.parent, encoding="utf-8", delete=False) as tmp:
        json.dump(payload, tmp, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
        tmp.write("\n")
    os.replace(tmp.name, output)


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
    row = extract(json.loads(file.read_text(encoding="utf-8")), path, device)
    age = (datetime.now(SHANGHAI).date() - timestamp(row["at"]).date()).days
    if not 0 <= age <= (89 if reuse else 1):
        raise ValueError("unexpected report date")
    return row


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True, help="Public summary JSON")
    parser.add_argument("--reports", type=Path, required=True, help="Private raw report directory")
    parser.add_argument("--page", choices=PAGES, action="append")
    parser.add_argument("--device", choices=DEVICES)
    parser.add_argument("--from-reports", action="store_true", help="Reuse saved production reports")
    args = parser.parse_args(argv)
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
            try:
                row = measure(path, device, args.reports, args.from_reports)
                successes.append(row)
                print(f"{device} {path} {row['score']}/100", flush=True)
            except ERRORS as exc:
                print(f"Failed {device} {path} ({type(exc).__name__})", file=sys.stderr)
                failed = True
    if successes:
        save_history(args.output, previous + successes, datetime.now(SHANGHAI).date())
    return int(failed)


if __name__ == "__main__":
    sys.exit(main())
