"""Publish only the latest status and aggregate counts of each site check."""

import argparse
from datetime import datetime, timedelta, timezone
import json
import os
from pathlib import Path
import re

SHANGHAI = timezone(timedelta(hours=8))
STATUSES = ("success", "failure", "skipped", "cancelled")
REPORTS = {"seo": "seo.log", "images": "article-image-check.md", "live": "live.md"}
FIELDS = {
    "seo": ("sitemap", "html", "reciprocal"),
    "images": ("references", "urls", "failed", "missingDimensions"),
    "live": ("pages", "assets", "failed"),
    "links": (),
}


def counts(name, status, directory):
    if name not in REPORTS or status not in ("success", "failure"):
        return {}
    path = directory / REPORTS[name]
    if not path.is_file():
        return {}
    # Ignore diagnostic lines, including URLs and error messages from third parties.
    with path.open(encoding="utf-8", errors="replace") as report:
        lines = [report.readline().strip() for _ in range(4)]
    if name == "seo":
        matches = [re.match(rf"PASS: ([0-9]+) {label}\b", line) for line, label in zip(
            lines, ("sitemap pages", "reciprocal links", "HTML pages"))]
        if all(matches):
            sitemap, reciprocal, html = (int(match[1]) for match in matches)
            return {"sitemap": sitemap, "html": html, "reciprocal": reciprocal}
    elif name == "images":
        refs = re.fullmatch(r"([0-9]+) 处图片引用涉及 ([0-9]+) 个默认地址及 ([0-9]+) 个额外响应式地址。", lines[2])
        summary = re.fullmatch(r"检查 ([0-9]+) 个不同地址，解码或读取失败 ([0-9]+) 个，缺少有效宽高的默认地址 ([0-9]+) 个。", lines[3])
        if refs and summary:
            references, default, extra = map(int, refs.groups())
            urls, failed, missing = map(int, summary.groups())
            if default + extra == urls and failed <= urls and missing <= default:
                return dict(zip(FIELDS[name], (references, urls, failed, missing)))
    elif name == "live":
        summary = re.fullmatch(r"检查 ([0-9]+) 个页面及 ([0-9]+) 个资源，失败 ([0-9]+) 项。", lines[3])
        if summary:
            pages, assets, failed = map(int, summary.groups())
            if failed <= pages + assets:
                return dict(zip(FIELDS[name], (pages, assets, failed)))
    return {}


def validate(data):
    if (not isinstance(data, dict) or set(data) != {"version", "checks"}
            or type(data["version"]) is not int or data["version"] != 1
            or not isinstance(data["checks"], dict)):
        raise ValueError("invalid health summary")
    for name, row in data["checks"].items():
        if (name not in FIELDS or not isinstance(row, dict)
                or set(row) != {"at", "status", "revision", "runId", "counts"}
                or row["status"] not in STATUSES
                or not isinstance(row["revision"], str) or not re.fullmatch("[a-f0-9]{40}", row["revision"])
                or type(row["runId"]) is not int or not 0 < row["runId"] < 2**53
                or not isinstance(row["at"], str)
                or not re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}\+08:00", row["at"])):
            raise ValueError("invalid health check")
        datetime.fromisoformat(row["at"])
        values = row["counts"]
        if (not isinstance(values, dict) or values and set(values) != set(FIELDS[name])
                or any(type(n) is not int or not 0 <= n < 2**53 for n in values.values())
                or values and row["status"] in ("skipped", "cancelled")):
            raise ValueError("invalid health counts")
    return data["checks"]


def capture(statuses, revision, run_id, directory):
    rows = {}
    for name, status in statuses.items():
        values = counts(name, status, directory)
        # The link checker may finish long after SEO and the live checks.
        at = datetime.now(SHANGHAI)
        if values:
            at = datetime.fromtimestamp((directory / REPORTS[name]).stat().st_mtime, SHANGHAI)
        rows[name] = {"at": at.isoformat(timespec="seconds"), "status": status,
                      "revision": revision, "runId": run_id, "counts": values}
    data = {"version": 1, "checks": rows}
    validate(data)
    return data


def merge(previous, incoming, output):
    rows = validate(json.loads(previous.read_text())) if previous.exists() else {}
    for name, row in validate(incoming).items():
        # A queued weekly run may be published after a more recent release.
        if name not in rows or row["at"] >= rows[name]["at"]:
            rows[name] = row
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps({"version": 1, "checks": rows}, indent=2) + "\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    collect = commands.add_parser("capture")
    for check in FIELDS:
        collect.add_argument("--" + check, choices=STATUSES)
    collect.add_argument("--revision", default=os.getenv("GITHUB_SHA"))
    combine = commands.add_parser("merge")
    combine.add_argument("previous", type=Path)
    combine.add_argument("output", type=Path)
    args = parser.parse_args()
    if args.command == "capture":
        selected = {name: getattr(args, name) for name in FIELDS if getattr(args, name)}
        print(json.dumps(capture(selected, args.revision, int(os.environ["GITHUB_RUN_ID"]), Path.cwd())))
    else:
        merge(args.previous, json.loads(os.environ["HEALTH_UPDATE"]), args.output)
