"""Run with python3 -B -m unittest discover -s scripts/performance."""

import io
import json
import tempfile
import unittest
from datetime import datetime, timedelta
from pathlib import Path
from unittest.mock import patch

import measure
from merge import merge


def example(device="mobile"):
    url = "https://kubeinfo.cn/tools/"
    return {
        "requestedUrl": url, "finalDisplayedUrl": url, "mainDocumentUrl": url,
        "fetchTime": datetime.now(measure.SHANGHAI).isoformat(),
        "lighthouseVersion": "12.8.2",
        "configSettings": {"formFactor": device},
        "categories": {"performance": {"score": 0.93}},
        "audits": {
            "largest-contentful-paint": {"numericValue": 1800.37},
            "first-contentful-paint": {"numericValue": 1500.5},
            "total-blocking-time": {"numericValue": 0},
            "cumulative-layout-shift": {"numericValue": 0.002},
            "render-blocking-insight": {"score": 0, "title": "https://example.org/private"},
            "network-requests": {"details": {"items": [
                {"url": url, "resourceType": "Document", "statusCode": 200},
                {"url": "https://example.org/?name=private"},
            ]}},
            "resource-summary": {"details": {"items": [
                {"resourceType": "total", "transferSize": 400, "requestCount": 7},
                {"resourceType": "script", "transferSize": 200},
                {"resourceType": "stylesheet", "transferSize": 80},
                {"resourceType": "image", "transferSize": 0},
            ]}},
        },
    }


class MeasureTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.output = self.root / "public" / "history.json"
        self.args = ["--reports", str(self.root), "--output", str(self.output), "--page", "/tools/"]

    def test_release_preserves_all_runs_and_deduplicates_static_seed(self):
        daily = self.root / "daily.json"
        today = datetime.now(measure.SHANGHAI).replace(hour=9)
        report = example()
        report["fetchTime"] = today.isoformat()
        old = measure.extract(report, "/tools/", "mobile")
        measure.save_history(self.output, [old], today.date())
        new = {**old, "at": today.replace(hour=10).isoformat(timespec="seconds"),
               "score": 85, "revision": "a" * 40, "retried": True}
        measure.save_history(daily, [old, new], today.date())
        merge(self.output, daily, self.output)
        self.assertEqual(measure.read_history(self.output), [old, new])
        legacy = {k: v for k, v in new.items() if k not in ("revision", "retried")}
        measure.save_history(daily, [legacy], today.date())
        merge(self.output, daily, daily)
        self.assertEqual(measure.read_history(daily), [old, new])
        daily.write_text("bad")
        with self.assertRaises(ValueError):
            merge(self.output, daily, self.output)
        self.assertEqual(measure.read_history(self.output), [old, new])

    def test_extract(self):
        report = example()
        report["fetchTime"] = "2026-12-29T16:00:00.123Z"
        row = measure.extract(report, "/tools/", "mobile")
        self.assertEqual(row["date"], "2026-12-30")
        self.assertEqual(row["at"], "2026-12-30T00:00:00+08:00")
        self.assertEqual((row["score"], row["lcp"], row["cls"], row["tbt"]), (93, 1800, 0.002, 0))
        self.assertEqual([row[k] for k in ("requests", "bytes", "js", "css", "images")],
                         [7, 400, 200, 80, 0])
        self.assertEqual(len(row["tips"]), 1)
        self.assertNotIn("private", json.dumps(row))

    def test_invalid_data(self):
        for changes in [{"runtimeError": {"code": "NO_FCP"}}, {"requestedUrl": "http://localhost/"},
                        {"finalDisplayedUrl": "https://kubeinfo.cn/404.html"},
                        {"configSettings": {"formFactor": "desktop"}},
                        {"categories": {"performance": {"score": None}}}]:
            with self.subTest(changes=changes), self.assertRaises(ValueError):
                measure.extract({**example(), **changes}, "/tools/", "mobile")
        report = example()
        report["audits"]["network-requests"]["details"]["items"][0]["statusCode"] = 403
        with self.assertRaises(ValueError):
            measure.extract(report, "/tools/", "mobile")
        for invalid in [True, -1, float("nan"), float("inf"), "foo"]:
            report = example()
            report["audits"]["cumulative-layout-shift"]["numericValue"] = invalid
            with self.assertRaises(ValueError):
                measure.extract(report, "/tools/", "mobile")

    def test_diagnostics_only_use_fixed_labels(self):
        report = example()
        row = measure.extract(report, "/tools/", "mobile")
        report["environment"] = {"hostUserAgent": "HeadlessChrome/159.0 private"}
        report["audits"]["network-requests"]["details"]["items"].extend([
            {"url": measure.SITE + "/secret.css", "resourceType": "Stylesheet", "statusCode": 404},
            {"url": "https://private.example/script.js", "resourceType": "Script", "statusCode": 500},
        ])
        report["audits"]["long-tasks"] = {"details": {"items": [
            {"url": "https://kubeinfo.cn/tools/", "duration": 55},
            {"url": "https://private.example/path?q=secret", "duration": 321},
        ]}}
        report["audits"]["layout-shifts"] = {"details": {"items": [
            {"node": {"selector": "main > section.guide", "nodeLabel": "private"}, "score": 0.6},
        ]}}
        notes = measure.diagnostic_summary(report, row)
        self.assertIn("最长任务 321 ms（第三方资源）", notes)
        self.assertIn("最大位移涉及说明区（0.6000）", notes)
        self.assertIn("Chrome 159", notes)
        self.assertIn("站内脚本和样式请求失败 1 次", notes)
        self.assertNotRegex(notes, r"private|secret|https|selector")

    def test_window_and_all_runs_same_day(self):
        samples = []
        today = datetime.now(measure.SHANGHAI).replace(hour=12)
        for day in [0, 89, 90, 1]:
            report = example()
            report["fetchTime"] = (today - timedelta(days=day)).isoformat()
            samples.append(measure.extract(report, "/tools/", "mobile"))
        older = {**samples[0], "score": 20, "at": today.replace(hour=1).isoformat(timespec="seconds")}
        measure.save_history(self.output, samples + [older], today.date())
        saved = measure.read_history(self.output)
        self.assertEqual(len(saved), 4)
        self.assertEqual(saved[-2], older)
        self.assertEqual(saved[-1], samples[0])
        self.assertEqual(saved[0], samples[1])

    def test_validate_metadata_and_first_party_assets(self):
        row = measure.extract(example(), "/tools/", "mobile")
        for extra in [{"revision": "private"}, {"revision": None}, {"revision": "Z" * 40}, {"retried": 1},
                      {"retried": False}, {"url": "private"}]:
            with self.subTest(extra=extra), self.assertRaises(ValueError):
                measure.validate({**row, **extra})
        for request in [
            {"resourceType": "Script", "statusCode": 0},
            {"resourceType": "Stylesheet", "statusCode": 404},
            {"resourceType": "Script", "statusCode": 200, "finished": False},
            {"resourceType": "Script", "statusCode": 200, "mimeType": "text/html"},
            {"url": measure.SITE + "/failed.js?query=private"},
        ]:
            report = example()
            report["audits"]["network-requests"]["details"]["items"].append(
                {"url": measure.SITE + "/asset", **request})
            with self.subTest(request=request), self.assertRaises(measure.AssetFailure):
                measure.extract(report, "/tools/", "mobile")
        report = example()
        report["audits"]["network-requests"]["details"]["items"].extend([
            {"url": "https://private.example/test.js", "resourceType": "Script", "statusCode": 404},
            {"url": measure.SITE + "/logo.png", "resourceType": "Image", "statusCode": 404},
        ])
        self.assertEqual(measure.extract(report, "/tools/", "mobile")["score"], 93)

    @patch("sys.stdout", new_callable=io.StringIO)
    @patch("measure.subprocess.run")
    def test_retry_keeps_only_recovered_results_and_previous_valid_samples(self, run, log):
        broken = {"url": measure.SITE + "/secret.css", "resourceType": "Stylesheet", "statusCode": 404}
        previous = measure.extract(example("desktop"), "/tools/", "desktop")
        measure.save_history(self.output, [previous], datetime.now(measure.SHANGHAI).date())

        def produce(command, **kwargs):
            device = "desktop" if "--preset=desktop" in command else "mobile"
            report = example(device)
            if run.call_count != 2:
                report["audits"]["network-requests"]["details"]["items"].append(broken)
                report["categories"]["performance"]["score"] = 1.0
            path = next(s.split("=", 1)[1] for s in command if s.startswith("--output-path="))
            Path(path).write_text(json.dumps(report))

        run.side_effect = produce
        self.assertEqual(measure.main(self.args + ["--revision", "a" * 40]), 1)
        self.assertEqual(run.call_count, 4)
        saved = measure.read_history(self.output)
        self.assertEqual(len(saved), 2)
        self.assertIn(previous, saved)
        recovered = next(row for row in saved if row["device"] == "mobile")
        self.assertEqual(recovered["score"], 93)
        self.assertEqual(recovered["revision"], "a" * 40)
        self.assertIs(recovered["retried"], True)
        self.assertIn("mobile /tools/ 复测通过", log.getvalue())
        self.assertIn("desktop /tools/ 检测失败", log.getvalue())
        self.assertNotIn("secret", log.getvalue())

    @patch("measure.subprocess.run")
    def test_replay_broken_report_never_starts_a_live_capture(self, run):
        report = example()
        report["audits"]["network-requests"]["details"]["items"].append(
            {"url": measure.SITE + "/bad.js", "statusCode": 404})
        (self.root / "lh-mobile-tools.json").write_text(json.dumps(report))
        self.assertEqual(measure.main(self.args + ["--device", "mobile", "--from-reports"]), 1)
        run.assert_not_called()
        self.assertFalse(self.output.exists())

    def test_partial_and_total_failure(self):
        args = self.args + ["--from-reports"]
        mobile = self.root / "lh-mobile-tools.json"
        desktop = self.root / "lh-desktop-tools.json"
        mobile.write_text(json.dumps(example()))
        desktop.write_text(json.dumps(example("desktop")))
        self.assertEqual(measure.main(args), 0)
        mobile.write_text("invalid")
        update = example("desktop")
        update["categories"]["performance"]["score"] = 0.81
        desktop.write_text(json.dumps(update))
        self.assertEqual(measure.main(args), 1)
        saved = measure.read_history(self.output)
        self.assertEqual({s["device"]: s["score"] for s in saved}, {"mobile": 93, "desktop": 81})
        previous = self.output.read_bytes()
        desktop.write_text("{}")
        self.assertEqual(measure.main(args), 1)
        self.assertEqual(self.output.read_bytes(), previous)

    @patch("measure.subprocess.run")
    def test_keep_invalid_history_for_recovery(self, run):
        self.output.parent.mkdir()
        bad = measure.extract(example(), "/tools/", "mobile")
        bad["tips"] = ["private-data"]
        before = json.dumps({"version": 1, "samples": [bad]})
        self.output.write_text(before)
        self.assertEqual(measure.main(self.args), 1)
        self.assertEqual(self.output.read_text(), before)
        run.assert_not_called()

    @patch("measure.subprocess.run")
    def test_both_presets(self, run):
        def produce(command, **kwargs):
            device = "desktop" if "--preset=desktop" in command else "mobile"
            self.assertIn("https://kubeinfo.cn/tools/", command)
            self.assertTrue(kwargs["check"])
            report = next(s for s in command if s.startswith("--output-path="))
            Path(report.split("=", 1)[1]).write_text(json.dumps(example(device)))
        run.side_effect = produce
        self.assertEqual(measure.main(self.args), 0)
        self.assertEqual(run.call_count, 2)
        self.assertEqual(len(measure.read_history(self.output)), 2)


if __name__ == "__main__":
    unittest.main()
