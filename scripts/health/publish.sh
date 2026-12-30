#!/usr/bin/env bash
# Run under kubeinfo-gh-pages, after checking out the current publishing branch.
set -euo pipefail
history=toolbox-stats/health.json
if [[ -n "${EXPECTED_RELEASE:-}" && "$(cat published/toolbox-stats/release.txt)" != "$EXPECTED_RELEASE" ]]; then
  echo '::notice::站点已发布新版本，跳过过期的线上验收结果'
  exit 0
fi
python3 scripts/health/summary.py merge "published/$history" "published/$history"
cd published
git config user.name 'github-actions[bot]'
git config user.email '41898282+github-actions[bot]@users.noreply.github.com'
git add -- "$history"
if ! git diff --cached --quiet; then
  git commit -m 'Update site health checks'
  git push origin HEAD:gh-pages
fi
