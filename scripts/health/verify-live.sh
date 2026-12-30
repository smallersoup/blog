#!/usr/bin/env bash
# A new query string avoids accepting a cached release marker.
set -euo pipefail
for ((i=1; i<=$1; i++)); do
  url="https://kubeinfo.cn/toolbox-stats/release.txt?run=$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT-$1-$i"
  if revision=$(curl -fsSL --max-time 10 "$url") && [[ "$revision" == "$EXPECTED_RELEASE" ]]; then
    exit 0
  fi
  if ((i < $1)); then sleep 15; fi
done
echo '::error::无法确认线上版本与待验收版本一致，保留上次验收结果'
exit 1
