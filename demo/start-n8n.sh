#!/bin/sh
# Prepares the workflow the way a person would by hand (accounts, sheet ID, publish), then starts n8n.
set -e
node /repo/demo/prepare.js

# A new n8n has to start once before it can store accounts. Publishing takes effect at the second start.
n8n start > /tmp/first-start.log 2>&1 &
first=$!
tries=0
until wget -q -O /dev/null http://127.0.0.1:5678/healthz/readiness; do
  tries=$((tries + 1))
  if [ "$tries" -gt 180 ]; then cat /tmp/first-start.log; exit 1; fi
  sleep 1
done
n8n import:credentials --input=/tmp/credentials.json
n8n import:workflow --input=/tmp/workflow.json
n8n publish:workflow --id=shopJobToInvoice
kill "$first"
wait "$first" || true
rm /tmp/credentials.json
exec n8n start
