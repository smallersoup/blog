"""Summarize weekly mobile Lighthouse reports without gating on a single score."""

import json
from pathlib import Path
from urllib.parse import urlsplit


def row(path):
    result = json.loads(path.read_text())
    if result.get("runtimeError"):
        raise ValueError(result["runtimeError"]["message"])
    audits = result["audits"]
    page = urlsplit(result["requestedUrl"]).path
    score = result["categories"]["performance"]["score"]
    lcp = audits["largest-contentful-paint"]["numericValue"]
    cls = audits["cumulative-layout-shift"]["numericValue"]
    tbt = audits["total-blocking-time"]["numericValue"]
    resources = audits["network-requests"]["details"]["items"]
    size = audits["total-byte-weight"]["numericValue"]
    return (f"| `{page}` | {score * 100:.0f} | {lcp / 1000:.2f} | {cls:.3f} | "
            f"{tbt:.0f} | {len(resources)} | {size / 1024:.0f} |")


if __name__ == "__main__":
    lines = ["## Lighthouse 移动端实验室测量", "",
             "| 页面 | 性能分 | LCP (s) | CLS | TBT (ms) | 请求数 | 传输量 (KiB) |",
             "|---|---:|---:|---:|---:|---:|---:|"]
    errors = []
    reports = sorted(Path(".").glob("lh-*.json"))
    if not reports:
        errors.append("没有生成 Lighthouse 报告。")
    for path in reports:
        try:
            lines.append(row(path))
        except (OSError, ValueError, KeyError, TypeError) as error:
            errors.append(f"- {path.name} 测量失败，{error}")
    lines += ["", "每页仅测量一次。TBT 为实验室总阻塞时间，真实用户 INP 需要另行测量。", "", *errors]
    report = "\n".join(lines)
    Path("performance.md").write_text(report + "\n")
    print(report)
    raise SystemExit(bool(errors))
