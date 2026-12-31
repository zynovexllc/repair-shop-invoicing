#!/usr/bin/env bash
# Runs a damaged copy of the workflow. Succeeds only if the checks noticed the damage.
#   ./demo/must-fail.sh duplicate-guard
cd "$(dirname "$0")/.." || exit 2
./demo.sh --without "${1:-}"
code=$?
if [ "$code" -eq 1 ] && grep -qF 'Noticed: **yes**' "reports/without-$1.md"; then
  echo "GOOD: the checks noticed the removed protection ($1)."
else
  echo "BAD: the checks did not notice the removed protection (exit code $code)." >&2
  exit 1
fi
