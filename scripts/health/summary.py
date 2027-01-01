"""Publish only the latest status and aggregate counts of each site check."""

import argparse
from collections import Counter
import csv
from datetime import datetime, timedelta, timezone
import json
import os
from pathlib import Path
import re

SHANGHAI = timezone(timedelta(hours=8))
STATUSES = ("success", "failure", "skipped", "cancelled")
REPORTS = {"seo": "seo.log", "images": "article-image-check.md", "live": "live.md", "links": "links.md"}
COVER_FIELDS = ("coverReferences", "coverUrls", "coverErrors")
FIELDS = {
    "seo": ("sitemap", "html", "reciprocal"),
    "images": ("references", "urls", "failed", "missingDimensions"),
    "live": ("pages", "assets", "failed"),
    "links": ("urls", "failed", "missing", "sharing", "forbidden", "timeouts"),
}


def link_counts(report, review=None):
    # Lychee counts occurrences, including cached errors. Keep those counts
    # separate from the number of distinct URLs and from sharing widgets.
    totals = {}
    issues = []
    source = ""
    for line in report:
        if line.startswith("#"):
            page = re.fullmatch(r"### (?:Errors|Timeouts) in (?:\./)?public/(.+/)index\.html", line.strip())
            source = "https://kubeinfo.cn/" + page[1] if page else ""
        field = re.fullmatch(r"\|[^|]*?\b(Unique|Errors|Timeouts)\s*\|\s*(\d+)\s*\|", line.strip())
        if field:
            totals[field[1]] = int(field[2])
        issue = re.match(r"^\* \[([A-Z0-9][A-Z0-9_-]*)\] <([^>]+)>", line)
        if issue:
            issues.append((*issue.groups(), source))
    if set(totals) != {"Unique", "Errors", "Timeouts"} or not totals["Unique"]:
        return {}
    if len(issues) != totals["Errors"] + totals["Timeouts"]:
        return {}
    categories = Counter()
    rows = []
    labels = {"missing": "404 或 410", "sharing": "Reddit 分享按钮", "forbidden": "其他访问受限",
              "timeouts": "超时", "other": "其他异常"}
    for code, url, article in issues:
        if code == "403" and url.startswith("https://reddit.com/submit/?url=https://kubeinfo.cn/"):
            category = "sharing"
        elif code in ("404", "410"):
            category = "missing"
        elif code == "403":
            category = "forbidden"
        elif code == "TIMEOUT":
            category = "timeouts"
        else:
            category = "other"
        categories[category] += 1
        # Never export arbitrary report text as a spreadsheet formula.
        target = url if url.startswith(("https://", "http://")) else "见 links.md"
        rows.append((labels[category], code, target, article))
    if categories["timeouts"] != totals["Timeouts"]:
        return {}
    if review:
        with review.open("w", encoding="utf-8-sig", newline="") as output:
            writer = csv.writer(output)
            writer.writerow(("分类", "状态", "待核查地址", "引用页面", "引用次数"))
            for row, number in sorted(Counter(rows).items()):
                writer.writerow((*row, number))
    return {"urls": totals["Unique"], "failed": len(issues),
            **{key: categories[key] for key in labels if key != "other"}}


def counts(name, status, directory, review=None):
    if name not in REPORTS or status not in ("success", "failure"):
        return {}
    path = directory / REPORTS[name]
    if not path.is_file():
        return {}
    # Ignore diagnostic lines, including URLs and error messages from third parties.
    with path.open(encoding="utf-8", errors="replace") as report:
        if name == "links":
            return link_counts(report, review)
        lines = [report.readline().strip() for _ in range(5)]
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
                result = dict(zip(FIELDS[name], (references, urls, failed, missing)))
                if lines[4].startswith("另查相关文章封面"):
                    covers = re.fullmatch(r"另查相关文章封面 ([0-9]+) 处，涉及 ([0-9]+) 个站内地址，异常 ([0-9]+) 处。", lines[4])
                    if not covers or int(covers[3]) > int(covers[1]):
                        return {}
                    result.update(zip(COVER_FIELDS, map(int, covers.groups())))
                return result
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
        fields = set(FIELDS[name])
        # Accept pre-upgrade reports, but never publish a partial set of cover counts.
        if name == "images" and isinstance(values, dict) and not values.keys().isdisjoint(COVER_FIELDS):
            fields.update(COVER_FIELDS)
        if (not isinstance(values, dict) or values and set(values) != fields
                or any(type(n) is not int or not 0 <= n < 2**53 for n in values.values())
                or values and row["status"] in ("skipped", "cancelled")):
            raise ValueError("invalid health counts")
        if name == "images" and values.get("coverErrors", 0) > values.get("coverReferences", 0):
            raise ValueError("invalid cover breakdown")
        if name == "links" and values and sum(values[k] for k in ("missing", "sharing", "forbidden", "timeouts")) > values["failed"]:
            raise ValueError("invalid link breakdown")
    return data["checks"]


def capture(statuses, revision, run_id, directory, review=None):
    rows = {}
    for name, status in statuses.items():
        values = counts(name, status, directory, review)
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
    collect.add_argument("--review", type=Path)
    combine = commands.add_parser("merge")
    combine.add_argument("previous", type=Path)
    combine.add_argument("output", type=Path)
    args = parser.parse_args()
    if args.command == "capture":
        selected = {name: getattr(args, name) for name in FIELDS if getattr(args, name)}
        print(json.dumps(capture(selected, args.revision, int(os.environ["GITHUB_RUN_ID"]), Path.cwd(), args.review)))
    else:
        merge(args.previous, json.loads(os.environ["HEALTH_UPDATE"]), args.output)
