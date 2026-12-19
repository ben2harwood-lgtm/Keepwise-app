#!/usr/bin/env bash
# mobile.yml is path-filtered. A manual run on ultimate can supply missing evidence.
set -euo pipefail
api="repos/$GITHUB_REPOSITORY/actions"
run=$(gh api "$api/workflows/mobile.yml/runs?branch=ultimate&head_sha=$GITHUB_SHA&status=success" |
  jq -r --arg sha "$GITHUB_SHA" --arg repo "$GITHUB_REPOSITORY" '
    first(.workflow_runs[] | select(
      .head_sha == $sha and .head_branch == "ultimate" and .head_repository.full_name == $repo
      and (.event == "push" or .event == "workflow_dispatch")
      and .status == "completed" and .conclusion == "success"
    ) | .id) // empty')
if [[ ! "$run" =~ ^[0-9]+$ ]]; then
  echo "Run Mobile apps on ultimate for $GITHUB_SHA before signing." >&2
  exit 1
fi
gh api "$api/runs/$run/jobs" | jq -e --arg sha "$GITHUB_SHA" '
  [.jobs[] | select(.head_sha == $sha and .conclusion == "success") | .name]
  | index("android") != null and index("ios") != null' >/dev/null || {
  echo "Missing successful Android or iOS job for $GITHUB_SHA in Mobile apps run $run." >&2
  exit 1
}
echo "Verified native jobs in Mobile apps run $run for $GITHUB_SHA."
