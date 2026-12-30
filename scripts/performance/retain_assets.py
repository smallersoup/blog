"""Keep assets referenced by the last three releases while cached pages expire."""

import hashlib
import json
import subprocess
import sys
from pathlib import Path


# Only match generated, content-addressed resources. Never copy the old pages,
# search indexes, service worker, or the dashboard's mutable history.
ASSET = (
    r"/((css|js|lib/zoom|tools)/[a-zA-Z0-9_.-]+\.[a-f0-9]{64}([a-f0-9]{64})?\.(js|css|webmanifest)"
    r"|search/(zh-cn|en)/[0-9]+\.[a-f0-9]{64}\.json)"
)


def retain(public, repo=Path("."), branch="origin/gh-pages"):
    def git(*args):
        return subprocess.check_output(["git", *args], cwd=repo)

    # Daily Lighthouse commits and assets copied by earlier invocations must
    # neither advance the release window nor extend a file's lifetime.
    releases = git("log", "--first-parent", "-3", "--format=%H", branch,
                   "--", "toolbox-stats/release.txt").decode().splitlines()
    # Keep an older shard only when every text in it is still public. In
    # particular a deletion, draft or redaction must not reappear via search.
    published = set()
    for shard in public.glob("search/*/[0-9]*.*.json"):
        published.update(json.loads(shard.read_bytes()).items())
    kept = []
    for rev in releases or [branch]:
        try:
            matches = git("grep", "--no-color", "-hIoE", ASSET, rev, "--", "*.html", "index.json", "en/index.json")
        except subprocess.CalledProcessError as error:
            if error.returncode == 1:  # git grep found no matches
                continue
            raise
        files = set(git("ls-tree", "-r", "--name-only", rev).decode().splitlines())
        for url in sorted(set(matches.decode().splitlines())):
            name = url.removeprefix("/")
            target = public / name
            if name not in files or target.exists():
                continue
            data = git("show", f"{rev}:{name}")
            digest = name.rsplit(".", 2)[1]
            algorithm = hashlib.sha256 if len(digest) == 64 else hashlib.sha512
            if algorithm(data).hexdigest() != digest:
                raise ValueError(f"Fingerprint mismatch for {name} at {rev}")
            if name.startswith("search/") and not json.loads(data).items() <= published:
                continue
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(data)
            kept.append(name)
    return kept


if __name__ == "__main__":
    for asset in retain(Path(sys.argv[1])):
        print(f"Retained {asset}")
