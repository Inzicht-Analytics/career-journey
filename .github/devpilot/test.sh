#!/usr/bin/env bash
set -euo pipefail

tree=${1:?tested tree required}
[[ "$tree" =~ ^[0-9a-f]{40}$ ]]
test "$(git write-tree)" = "$tree"

scratch=$(mktemp -d)
container="devpilot-career-test-${GITHUB_RUN_ID:-$$}-${GITHUB_RUN_ATTEMPT:-1}"
docker=(docker --config "$scratch/docker")
cleanup() {
  "${docker[@]}" rm -f "$container" >/dev/null 2>&1 || true
  rm -rf "$scratch"
}
trap cleanup EXIT

if ! "${docker[@]}" info --format '{{json .}}' | jq -e '
  .OSType == "linux" and .CgroupVersion == "2" and
  .CgroupDriver != "none" and .MemoryLimit and .SwapLimit and
  .CpuCfsQuota and .PidsLimit and
  (.SecurityOptions | index("name=seccomp,profile=builtin") != null)
' >/dev/null; then
  echo 'The runner cannot enforce the required sandbox limits.' >&2
  exit 1
fi

image=node@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb
"${docker[@]}" pull "$image"
mkdir -p "$scratch/source"
git archive "$tree" | tar -x -C "$scratch/source"
npm ci --prefix "$scratch/source" --ignore-scripts --no-audit --no-fund

tar -C "$scratch/source" -cf - . | timeout --kill-after=5s 150s "${docker[@]}" run --rm -i \
  --name "$container" --pull=never --network=none --ipc=none --log-driver=none \
  --read-only --user=1000:1000 --cap-drop=ALL --security-opt=no-new-privileges \
  --pids-limit=64 --memory=768m --memory-swap=768m --cpus=1 \
  --tmpfs /workspace:rw,noexec,nosuid,nodev,size=256m,uid=1000,gid=1000,mode=0700 \
  --workdir /workspace --entrypoint /usr/bin/timeout "$image" --signal=KILL 140s /bin/sh -ec '
    tar -xf - --no-same-owner --no-same-permissions
    node node_modules/typescript/bin/tsc -b --pretty false
    node --experimental-strip-types --test tests/scoring.test.mjs tests/workArrangement.test.mjs tests/syncDeadline.test.mjs
  '
