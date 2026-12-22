#!/usr/bin/env bash
# Smoke-test the built Clickworker API. Requires .env, Postgres, Redis, and a built API.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"
cd "$ROOT"

PORT="${PORT:-4000}"
BASE="http://127.0.0.1:${PORT}"
LOG_FILE="$(mktemp -t clickworker-api-smoke.XXXXXX.log)"
INVALID_BODY_FILE="$(mktemp -t clickworker-api-invalid.XXXXXX.json)"
SERVER_PID=""

cleanup() {
  if [[ -n "$SERVER_PID" ]] && kill -0 "$SERVER_PID" 2>/dev/null; then
    kill "$SERVER_PID" 2>/dev/null || true
    wait "$SERVER_PID" 2>/dev/null || true
  fi
  rm -f "$LOG_FILE" "$INVALID_BODY_FILE"
}
trap cleanup EXIT

if [[ ! -f apps/api/dist/server.js ]]; then
  echo "Build the API first: npm run build -w @repo/api" >&2
  exit 1
fi

if curl -sf "$BASE/healthz" >/dev/null 2>&1; then
  echo "A server is already responding at $BASE. Stop it or set PORT." >&2
  exit 1
fi

PORT="$PORT" node apps/api/dist/server.js >"$LOG_FILE" 2>&1 &
SERVER_PID=$!

for _ in $(seq 1 40); do
  if curl -sf "$BASE/healthz" >/dev/null 2>&1; then
    break
  fi
  if ! kill -0 "$SERVER_PID" 2>/dev/null; then
    echo "API exited before becoming healthy. Log:" >&2
    cat "$LOG_FILE" >&2
    exit 1
  fi
  sleep 0.25
done

if ! curl -sf "$BASE/healthz" >/dev/null 2>&1; then
  echo "API did not become healthy within 10s. Log:" >&2
  cat "$LOG_FILE" >&2
  exit 1
fi

echo "GET /healthz"
curl -sf "$BASE/healthz"
echo

echo "GET /readyz"
curl -sf "$BASE/readyz"
echo

echo "GET /v1/jobs?limit=2"
curl -sf "$BASE/v1/jobs?limit=2" >/dev/null

echo "POST /v1/auth/login (invalid body)"
STATUS="$(curl -sS -o "$INVALID_BODY_FILE" -w '%{http_code}' \
  -X POST "$BASE/v1/auth/login" \
  -H 'content-type: application/json' \
  -d '{"identifier":"x","password":""}')"
if [[ "$STATUS" != "400" ]] || ! grep -q '"code":"VALIDATION_ERROR"' "$INVALID_BODY_FILE"; then
  echo "Expected 400 VALIDATION_ERROR, got ${STATUS}:" >&2
  cat "$INVALID_BODY_FILE" >&2
  exit 1
fi
echo "400 VALIDATION_ERROR envelope ok"

echo "POST /v1/auth/login (demo seeker)"
curl -sf -X POST "$BASE/v1/auth/login" \
  -H 'content-type: application/json' \
  -d '{"identifier":"sokha.chan@clickworker.com.kh","password":"demo123"}' >/dev/null
echo "Demo seeker login ok"

echo "Smoke test passed"
