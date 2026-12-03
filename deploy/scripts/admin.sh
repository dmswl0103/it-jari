#!/bin/sh
# 관리자(코디네이터) 권한 주기/빼기. 먼저 화면에서 그 이메일로 회원가입해 둔다.
#
#   ./scripts/admin.sh local grant you@example.com
#   ./scripts/admin.sh prod grant you@example.com          # 개발 머신에서 — SSH 로 서버에서 실행
#   ./scripts/admin.sh prod revoke you@example.com seeker  # seeker|owner 로 되돌리기
#   ./scripts/admin.sh prod list
set -eu
. "$(dirname "$0")/compose.sh"

resolve_env "${1:-}"
shift || true

if [ "$ENV_NAME" != local ] && [ "${ITJARI_ALLOW_REMOTE_ENV:-}" != 1 ]; then
    ssh_target
    exec ssh -p "$SSH_PORT" "$SSH_HOST" \
        "export PATH=\$PATH:/usr/local/bin ITJARI_ALLOW_REMOTE_ENV=1; cd '$SSH_PATH/deploy' && ./scripts/admin.sh $ENV_NAME $*"
fi

compose exec -T backend npm run --silent admin -- "$@"
