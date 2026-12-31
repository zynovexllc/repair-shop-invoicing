#!/usr/bin/env bash
# Runs the whole demo in Docker and prints PASSED or FAILED. Needs Docker only. No accounts.
#   ./demo.sh                             test the workflow
#   ./demo.sh --without duplicate-guard   test a copy with one protection removed (this should FAIL)
# Exit code: 0 passed, 1 a check failed, 2 the demo could not run.
set -uo pipefail
cd "$(dirname "$0")" || exit 2

name=demo
export BREAK=""
if [ "${1:-}" = "--without" ]; then
  case "${2:-}" in
    duplicate-guard|missing-info-stop|draft-memory) BREAK=$2; name=without-$2 ;;
    *) echo "Choose one of: duplicate-guard, missing-info-stop, draft-memory" >&2; exit 2 ;;
  esac
elif [ $# -gt 0 ]; then
  sed -n '2,5p' "$0"; exit 2
fi

run() { docker compose -p "repair-shop-$name" -f demo/docker-compose.yml "$@"; }
clean() { run down -v --remove-orphans >/dev/null 2>&1; }

docker compose version >/dev/null 2>&1 || { echo "Docker with Compose is needed: https://docs.docker.com/get-docker/" >&2; exit 2; }
trap clean EXIT
trap 'exit 2' INT TERM
clean
chmod -R a+rX demo workflow   # n8n runs as another user inside Docker and must be able to read these
rm -f "reports/$name.md" "reports/$name.json"
echo "Starting n8n and the stand-ins. The first time also downloads them. Allow about 10 minutes."
run up -d --quiet-pull || { run logs --tail 40; exit 2; }
run logs -f --no-log-prefix check
code=$(docker wait "$(run ps -aq check)")
mkdir -p reports
run cp check:/out/report.md "reports/$name.md" >/dev/null 2>&1 && run cp check:/out/result.json "reports/$name.json" >/dev/null 2>&1 \
  && echo "Report: reports/$name.md"
case "$code" in
  0|1) exit "$code" ;;
  *) echo "What n8n said:"; run logs --tail 40 n8n; exit 2 ;;
esac
