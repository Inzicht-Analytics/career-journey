#!/usr/bin/env bash
set -euo pipefail

patch=.github/devpilot/discovery-notice.patch
allowed=src/components/DiscoveryDashboard.tsx
base=$(git rev-parse HEAD)
kind=prepared
test -z "$(git status --porcelain --untracked-files=no)"
[[ "$(git ls-files --stage -- "$allowed")" == '100644 '* ]]

encoded=${PROPOSAL_PATCH:-}
expected_base=${PROPOSAL_BASE:-}
expected_digest=${PROPOSAL_SHA256:-}
if [[ -n "$encoded$expected_base$expected_digest" ]]; then
  if ! [[ "$expected_base" == "$base" && "$expected_digest" =~ ^[0-9a-f]{64}$ && -n "$encoded" && ${#encoded} -le 43692 ]]; then
    echo 'An exported patch must include its base commit, digest, and bounded base64 payload.' >&2
    exit 1
  fi
  kind=exported
  patch=$(mktemp)
  trap 'rm -f "$patch"' EXIT
  printf '%s' "$encoded" | base64 --decode > "$patch"
  test "$(wc -c < "$patch")" -le 32768
fi

digest=$(sha256sum "$patch" | cut -d ' ' -f 1)
if [[ "$kind" == exported && "$digest" != "$expected_digest" ]]; then
  echo 'The patch digest does not match the supplied bytes.' >&2
  exit 1
fi
test "$(git apply --numstat "$patch" | cut -f3-)" = "$allowed"
git apply --index --whitespace=error "$patch"
test "$(git diff --cached --name-only --no-renames)" = "$allowed"
test -z "$(git diff --cached --summary --no-renames)"

{
  printf 'base=%s\n' "$base"
  printf 'tree=%s\n' "$(git write-tree)"
  printf 'patch_digest=%s\n' "$digest"
  printf 'kind=%s\n' "$kind"
} >> "${GITHUB_OUTPUT:?GITHUB_OUTPUT is required}"
