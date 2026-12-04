#!/usr/bin/env bash
set -euo pipefail

test "$GITHUB_REPOSITORY" = Inzicht-Analytics/career-journey
test "$GITHUB_REF" = refs/heads/main
test "$GITHUB_EVENT_NAME" = workflow_dispatch
test "$TESTED_BASE" = "$STAGED_BASE"
test "$TESTED_TREE" = "$STAGED_TREE"
test "$TESTED_PATCH" = "$STAGED_PATCH"
test "$(git write-tree)" = "$TESTED_TREE"
test "$(git rev-parse HEAD)" = "$TESTED_BASE"

branch=devpilot/career-journey-discovery-status
ref="refs/heads/$branch"
main=$(git ls-remote origin refs/heads/main | cut -f1)
test "$main" = "$TESTED_BASE"

remote_head=$(git ls-remote origin "$ref" | cut -f1)
if [[ -n "$remote_head" ]]; then
  git fetch --no-tags origin "$ref"
  test "$(git rev-parse 'FETCH_HEAD^{tree}')" = "$TESTED_TREE"
  test "$(git rev-list --parents -n1 FETCH_HEAD)" = "$remote_head $TESTED_BASE"
else
  git -c user.name='github-actions[bot]' \
    -c user.email='41898282+github-actions[bot]@users.noreply.github.com' \
    commit -m 'Announce job discovery updates to screen readers'
  gh auth setup-git --hostname github.com
  git push origin "HEAD:$ref"
fi

existing=$(gh pr list --repo "$GITHUB_REPOSITORY" --base main --head "$branch" --state all --json url --jq '.[0].url // empty')
if [[ -n "$existing" ]]; then
  printf 'Pilot pull request already exists: %s\n' "$existing"
  exit 0
fi

gh pr create --repo "$GITHUB_REPOSITORY" --base main --head "$branch" --draft \
  --title 'Announce job discovery updates to screen readers' \
  --body "The discovery status region now stays mounted so screen readers can announce asynchronous updates. The exact patch passed TypeScript checking and the Career Journey tests in a network-disabled container. Tested tree: $TESTED_TREE. Actions run: $GITHUB_SERVER_URL/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID."
