#!/bin/sh
# 정지. 볼륨은 지우지 않는다 (DB 데이터 — 삭제가 필요하면 수동 `docker volume rm itjari_db-data`).
set -eu
. "$(dirname "$0")/compose.sh"

resolve_env "${1:-}"
shift || true
assert_runnable_here

compose down "$@"
