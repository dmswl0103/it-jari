#!/bin/sh
#   ./scripts/logs.sh local           # 전체
#   ./scripts/logs.sh local backend   # 한 서비스
#   ./scripts/logs.sh prod backend    # 개발 머신에서 — SSH 로 그 서버의 logs.sh 를 대신 실행
set -eu
. "$(dirname "$0")/compose.sh"

resolve_env "${1:-}"
shift || true

# prod 컨테이너는 그 서버에만 있다. 개발 머신에서 compose logs 를 돌리면 프로젝트 이름이 같아
# 로컬 컨테이너 로그가 prod 로그처럼 나온다 → 서버에서 대신 실행.
if [ "$ENV_NAME" != local ] && [ "${ITJARI_ALLOW_REMOTE_ENV:-}" != 1 ]; then
    ssh_target
    exec ssh -t -p "$SSH_PORT" "$SSH_HOST" \
        "export PATH=\$PATH:/usr/local/bin ITJARI_ALLOW_REMOTE_ENV=1; cd '$SSH_PATH/deploy' && ./scripts/logs.sh $ENV_NAME $*"
fi

compose logs -f --tail=200 "$@"
