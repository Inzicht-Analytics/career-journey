#!/usr/bin/env bash
set -euo pipefail

patch=.github/devpilot/discovery-notice.patch
allowed=src/components/DiscoveryDashboard.tsx
base=$(git rev-parse HEAD)
test -z "$(git status --porcelain --untracked-files=no)"
git apply --index --whitespace=error "$patch"
test "$(git diff --cached --name-only --no-renames)" = "$allowed"
test -z "$(git diff --cached --summary --no-renames)"

{
  printf 'base=%s\n' "$base"
  printf 'tree=%s\n' "$(git write-tree)"
  printf 'patch_digest=%s\n' "$(sha256sum "$patch" | cut -d ' ' -f 1)"
} >> "${GITHUB_OUTPUT:?GITHUB_OUTPUT is required}"
