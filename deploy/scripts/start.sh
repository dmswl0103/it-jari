#!/bin/sh
# 기동. local 은 개발 머신에서 바로, prod 는 **그 서버 위에서만**
# (ITJARI_ALLOW_REMOTE_ENV=1 — compose.sh assert_runnable_here 참조).
#
#   ./scripts/start.sh local            # 전체 (빌드 포함) → http://localhost:8088/it_jari/
#   ./scripts/start.sh local db         # DB 만 → 저장소 맨 위에서 npm run dev:all
#   ITJARI_ALLOW_REMOTE_ENV=1 ./scripts/start.sh prod     # 서버에서 — 전송받은 이미지로 교체
#
# DB 스키마는 backend 가 기동할 때 server/migrations/*.sql 중 안 한 것만 자동 적용한다.
set -eu
. "$(dirname "$0")/compose.sh"

resolve_env "${1:-}"
shift || true
assert_runnable_here

if [ "$ENV_NAME" = local ]; then
    compose up -d --build --wait "$@"
else
    for svc in backend frontend; do
        tag=$(image_tag "$svc")
        docker image inspect "$tag" > /dev/null 2>&1 || {
            echo "이미지 없음: $tag — 개발 머신에서 ./scripts/send_server.sh $ENV_NAME 를 먼저" >&2; exit 1; }
    done
    compose up -d --no-build --wait "$@"
fi
compose ps

echo
if [ "$ENV_NAME" = local ]; then
    echo "화면: http://localhost:$(env_value WEB_PORT || true)/it_jari/   (WEB_PORT 기본 8088)"
    echo "예시 데이터: ./scripts/seed.sh local"
else
    echo "화면: https://home.goldenmine.kr/it_jari/"
fi
echo "로그: ./scripts/logs.sh $ENV_NAME [서비스]"
