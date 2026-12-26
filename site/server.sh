#!/usr/bin/env bash
set -euo pipefail
# Preview the site locally, mirroring the production /score path so the absolute
# /score/... asset links resolve.  Served at http://localhost:8080/score/
#
# No rewrites are needed anywhere: invitations are /score/invite#<invitation>, served
# by invite/index.html, which reads the invitation after the '#' (see README.md).
ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
PORT="${1:-8080}"

STAGE="$(mktemp -d)"
SERVER_PID=""
cleanup() {
  [[ -n "$SERVER_PID" ]] && kill "$SERVER_PID" 2>/dev/null || true
  rm -rf "$STAGE"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
ln -s "$ROOT_DIR" "$STAGE/score"

echo "Serving $ROOT_DIR at http://localhost:${PORT}/score/  (Ctrl-C to stop)"
echo "  landing: http://localhost:${PORT}/score/"
echo "  invite:  http://localhost:${PORT}/score/invite#DEMO"
cd "$STAGE"
# Not `exec`: that would replace this shell and the cleanup above would never run.
python3 -m http.server "$PORT" &
SERVER_PID=$!
wait "$SERVER_PID"
