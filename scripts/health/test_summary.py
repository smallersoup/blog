"""Run with python3 -B -m unittest discover -s scripts/health."""

from copy import deepcopy
import csv
import json
import os
from pathlib import Path
import tempfile
import unittest

import summary


class HealthTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.output = self.root / "toolbox-stats/health.json"

    def capture(self, **statuses):
        return summary.capture(statuses, "b" * 40, 123, self.root)

    def test_real_report_formats(self):
        (self.root / "seo.log").write_text(
            "PASS: 258 sitemap pages, unique titles and descriptions, H1, canonical and tool guides\n"
            "PASS: 20 reciprocal links between 14 articles and 15 tools\n"
            "PASS: 340 HTML pages; unique head loaders; policy pages without tracking\n")
        (self.root / "article-image-check.md").write_text(
            "# 已发布文章图片检查\n\n534 处图片引用涉及 497 个默认地址及 954 个额外响应式地址。\n"
            "检查 1451 个不同地址，解码或读取失败 3 个，缺少有效宽高的默认地址 1 个。\n"
            "- https://example.com/private\n")
        (self.root / "live.md").write_text(
            "# 线上工具箱与看板检查\n\n本地目录包含 86 个中文工具和 12 个英文工具。\n"
            "检查 101 个页面及 19 个资源，失败 0 项。\n")
        os.utime(self.root / "live.md", (1767225600, 1767225600))
        data = self.capture(seo="success", images="failure", live="success", links="failure")
        rows = data["checks"]
        self.assertEqual(rows["seo"]["counts"], {"sitemap": 258, "html": 340, "reciprocal": 20})
        self.assertEqual(rows["images"]["counts"],
                         {"references": 534, "urls": 1451, "failed": 3, "missingDimensions": 1})
        self.assertEqual(rows["images"]["status"], "failure")
        self.assertEqual(rows["live"]["counts"], {"pages": 101, "assets": 19, "failed": 0})
        self.assertEqual(rows["live"]["at"], "2026-01-01T08:00:00+08:00")
        self.assertEqual(rows["links"]["counts"], {})
        self.assertNotIn("private", json.dumps(data))

    def test_related_cover_counts_are_separate_and_optional(self):
        report = self.root / "article-image-check.md"
        report.write_text("# 图片\n\n534 处图片引用涉及 497 个默认地址及 954 个额外响应式地址。\n"
                          "检查 1451 个不同地址，解码或读取失败 0 个，缺少有效宽高的默认地址 0 个。\n"
                          "另查相关文章封面 430 处，涉及 225 个站内地址，异常 2 处。\n")
        data = self.capture(images="failure")
        values = data["checks"]["images"]["counts"]
        self.assertEqual(values, dict(references=534, urls=1451, failed=0, missingDimensions=0,
                                      coverReferences=430, coverUrls=225, coverErrors=2))
        values.pop("coverErrors")
        with self.assertRaises(ValueError):
            summary.validate(data)
        report.write_text(report.read_text().replace("异常 2", "异常 431"))
        self.assertEqual(self.capture(images="failure")["checks"]["images"]["counts"], {})

    def test_incomplete_or_skipped_checks_have_no_counts(self):
        (self.root / "seo.log").write_text("PASS: 23 sitemap pages\nERROR\n")
        (self.root / "live.md").write_text("\n\n\n检查 101 个页面及 19 个资源，失败 0 项。\n")
        rows = self.capture(seo="failure", live="skipped", images="failure")["checks"]
        self.assertNotIn("links", rows)
        self.assertTrue(all(row["counts"] == {} for row in rows.values()))

    def test_link_occurrences_are_distinct_from_urls_and_share_buttons(self):
        report = self.root / "links.md"
        report.write_text(
            "| 🔗 Unique      | 13  |\n| ⏳ Timeouts | 1 |\n| 🚫 Errors | 5 |\n"
            "### Errors in public/posts/demo/index.html\n"
            "* [403] <https://reddit.com/submit/?url=https://kubeinfo.cn/posts/demo/>\n"
            "* [404] <https://example.org/lost> (cached)\n"
            "* [404] <https://example.org/lost>\n* [403] <https://example.org/private>\n"
            "* [ERROR] <=unsafe>\n"
            "## Timeouts per input\n### Timeouts in public/posts/中文示例/index.html\n"
            "* [TIMEOUT] <https://example.org/slow> (at 512:1254) | Request timed out\n")
        review = self.root / "link-review.csv"
        data = summary.capture({"links": "failure"}, "b" * 40, 123, self.root, review)
        self.assertEqual(data["checks"]["links"]["counts"], {
            "urls": 13, "failed": 6, "missing": 2, "sharing": 1, "forbidden": 1, "timeouts": 1})
        self.assertNotIn("example.org", json.dumps(data))
        with review.open(encoding="utf-8-sig", newline="") as file:
            rows = list(csv.DictReader(file))
        self.assertEqual(len(rows), 5)
        self.assertEqual(rows[0]["引用次数"], "2")
        self.assertEqual(rows[0]["引用页面"], "https://kubeinfo.cn/posts/demo/")
        timeout = next(row for row in rows if row["状态"] == "TIMEOUT")
        self.assertEqual(timeout["引用页面"], "https://kubeinfo.cn/posts/中文示例/")
        self.assertNotIn("=unsafe", review.read_text())
        report.write_text(report.read_text().replace("Errors | 5", "Errors | 7"))
        self.assertEqual(self.capture(links="failure")["checks"]["links"]["counts"], {})

    def test_timeout_sources_are_grouped_by_page_and_checked_against_totals(self):
        report = [
            "| Unique | 2 |", "| Errors | 0 |", "| Timeouts | 3 |",
            "### Timeouts in public/posts/one/index.html",
            "* [TIMEOUT] <https://example.org/slow>",
            "* [TIMEOUT] <https://example.org/slow> (cached)",
            "### Timeouts in ./public/posts/two/index.html",
            "* [TIMEOUT] <https://example.org/slow>",
        ]
        review = self.root / "link-review.csv"
        self.assertEqual(summary.link_counts(report, review)["timeouts"], 3)
        with review.open(encoding="utf-8-sig", newline="") as file:
            self.assertEqual([(r["引用页面"], r["引用次数"]) for r in csv.DictReader(file)], [
                ("https://kubeinfo.cn/posts/one/", "2"), ("https://kubeinfo.cn/posts/two/", "1")])
        report[-1] = "* [ERROR] <https://example.org/slow>"
        self.assertEqual(summary.link_counts(report), {})

    def test_link_counts_must_add_up(self):
        data = self.capture(links="failure")
        data["checks"]["links"]["counts"] = dict(urls=5, failed=1, missing=1, sharing=1, forbidden=0, timeouts=0)
        with self.assertRaises(ValueError):
            summary.validate(data)

    def test_release_and_weekly_updates_preserve_unrelated_and_newer_results(self):
        audit = self.capture(links="failure", live="success", seo="failure")
        audit["checks"]["seo"]["at"] = "2025-12-31T23:59:59+08:00"
        summary.merge(self.output, audit, self.output)
        release = self.capture(images="success", seo="success")
        summary.merge(self.output, release, self.output)
        update = self.capture(live="failure")
        summary.merge(self.output, update, self.output)
        summary.merge(self.output, self.capture(images="failure"), self.output)
        summary.merge(self.output, {"version": 1, "checks": {"seo": audit["checks"]["seo"]}}, self.output)
        rows = json.loads(self.output.read_text())["checks"]
        self.assertEqual(rows["seo"], release["checks"]["seo"])
        self.assertEqual(rows["images"]["status"], "failure")
        self.assertEqual(rows["links"], audit["checks"]["links"])
        self.assertEqual(rows["live"], update["checks"]["live"])

    def test_invalid_payload_is_not_published(self):
        valid = self.capture(links="success", live="failure")
        summary.merge(self.output, valid, self.output)
        for change in ({"url": "secret"}, {"runId": True}, {"at": "2026-02-29T01:00:00+08:00"},
                       {"revision": "X" * 40}, {"status": "unknown"}, {"counts": {"raw": "private"}},
                       {"counts": {"pages": 9, "assets": False, "failed": 1}},
                       {"counts": {"pages": 9, "assets": 9, "failed": -1}}):
            bad = deepcopy(valid)
            bad["checks"]["live"].update(change)
            with self.subTest(change=change), self.assertRaises(ValueError):
                summary.merge(self.output, bad, self.output)
        self.assertEqual(json.loads(self.output.read_text()), valid)
        self.output.write_text('{"version":1,"checks":{"other":{}}}')
        with self.assertRaises(ValueError):
            summary.merge(self.output, valid, self.output)
