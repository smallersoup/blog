import hashlib
import json
import subprocess
import tempfile
import unittest
from pathlib import Path

from retain_assets import retain


class RetainAssetsTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.repo = Path(directory.name) / "site"
        self.repo.mkdir()
        self.public = self.repo.parent / "public"
        self.git("init", "-q")

    def git(self, *args):
        subprocess.run(["git", "-c", "user.name=Test", "-c", "user.email=test@example.org",
                        *args], cwd=self.repo, check=True)

    def write(self, path, data):
        file = self.repo / path
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text(data)

    def commit(self):
        self.git("add", ".")
        self.git("commit", "-qm", "snapshot")

    def test_window_counts_releases_and_does_not_chain_old_assets(self):
        names = []
        for version in ["one", "two", "three", "four"]:
            name = f"tools/toolbox.min.{hashlib.sha256(version.encode()).hexdigest()}.css"
            names.append(name)
            self.write(name, version)
            self.write("tools/json/index.html", f'<link href="/{name}">')
            self.write("toolbox-stats/release.txt", version)
            self.commit()
            self.write("toolbox-stats/performance.json", version)
            self.commit()
        kept = retain(self.public, self.repo, "HEAD")
        self.assertCountEqual(kept, names[1:])
        self.assertEqual((self.public / names[-1]).read_text(), "four")
        self.assertEqual(retain(self.public, self.repo, "HEAD"), [])

    def test_only_existing_fingerprinted_dependencies_are_restored(self):
        script = f"js/main.{hashlib.sha512(b'script').hexdigest()}.js"
        body = json.dumps({"/en/": "current"})
        old = json.dumps({"/en/": "redacted"})
        shard = f"search/en/0.{hashlib.sha256(body.encode()).hexdigest()}.json"
        removed = f"search/en/1.{hashlib.sha256(old.encode()).hexdigest()}.json"
        current = self.public / "search/en/0.current.json"
        current.parent.mkdir(parents=True)
        current.write_text(json.dumps({"/en/": "current", "/en/new/": "added"}))
        self.write(script, "script")
        self.write(shard, body)
        self.write(removed, old)
        self.write("tools/sw.js", "worker")
        self.write("index.html", f"/{script} /tools/sw.js /tools/missing.{'a' * 64}.js")
        self.write("en/index.json", json.dumps([{"shards": ["/" + shard, "/" + removed]}]))
        self.commit()
        self.assertCountEqual(retain(self.public, self.repo, "HEAD"), [script, shard])

    def test_rejects_mismatched_content(self):
        path = f"tools/app.{'a' * 64}.webmanifest"
        self.write("index.html", f"/{path}")
        self.write(path, "wrong")
        self.commit()
        with self.assertRaisesRegex(ValueError, "Fingerprint mismatch"):
            retain(self.public, self.repo, "HEAD")
        self.assertFalse((self.public / path).exists())
