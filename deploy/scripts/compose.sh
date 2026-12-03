#!/bin/sh
# 공통 — 환경 이름 검증 + compose 인자 조립. 다른 스크립트가 `. scripts/compose.sh` 로 읽는다.
set -eu

# bake 관련 compose 버그 회피 ("failed to execute bake: read |0: file already closed")
export COMPOSE_BAKE=false

DEPLOY_DIR=$(cd "$(dirname "$0")/.." && pwd)
REPO_DIR=$(cd "$DEPLOY_DIR/.." && pwd)

# $1 = local|prod
resolve_env() {
    ENV_NAME="${1:-}"
    case "$ENV_NAME" in
        local | prod) ;;
        *)
            echo "사용법: $(basename "$0") <local|prod> ..." >&2
            exit 2
            ;;
    esac

    ENV_FILE="$DEPLOY_DIR/env/$ENV_NAME.env"
    if [ ! -f "$ENV_FILE" ]; then
        echo "env 파일 없음: $ENV_FILE" >&2
        echo "  cp $DEPLOY_DIR/env/$ENV_NAME.env.example $ENV_FILE  후 값을 채우세요." >&2
        exit 1
    fi

    COMPOSE_FILE="$DEPLOY_DIR/docker-compose.yml"
    COMPOSE_OVERRIDE="$DEPLOY_DIR/docker-compose.$ENV_NAME.yml"
}

env_value() { grep -E "^$1=" "$ENV_FILE" | tail -1 | cut -d= -f2-; }

compose() {
    BACKEND_IMAGE="$(image_tag backend)" FRONTEND_IMAGE="$(image_tag frontend)" docker compose \
        --project-directory "$DEPLOY_DIR" \
        -f "$COMPOSE_FILE" -f "$COMPOSE_OVERRIDE" \
        --env-file "$ENV_FILE" \
        "$@"
}

# 이 머신이 그 환경의 서버인지. 아니라면 기동 계열 명령을 막는다.
assert_runnable_here() {
    if [ "$ENV_NAME" = "local" ]; then
        return 0
    fi
    if [ "${ITJARI_ALLOW_REMOTE_ENV:-}" = "1" ]; then
        return 0
    fi
    cat >&2 <<MSG
거부: '$ENV_NAME' 환경을 이 머신에서 기동하려고 합니다.

운영은 **개발 머신에서 직접 배포하지 않는다**. 이미지만 보내고(scripts/send_server.sh),
서버에 들어가서 그 서버의 deploy/ 에서 실행합니다.

  ./scripts/send_server.sh $ENV_NAME   # 빌드 + 이미지/compose 파일 전송 + 서버에 docker load (컨테이너는 안 건드림)
  ssh <서버> 후  cd <배포경로>/deploy && ITJARI_ALLOW_REMOTE_ENV=1 ./scripts/start.sh $ENV_NAME

서버 위에서 실행 중이라면: ITJARI_ALLOW_REMOTE_ENV=1 ./scripts/start.sh $ENV_NAME
MSG
    exit 3
}

# 저장소 맨 위 package.json 의 version — 이미지 태그의 정본. 배포마다 여기만 올린다.
# 배포 서버엔 소스가 없으므로 send_server.sh 가 보낸 deploy/IMAGE_VERSION 을 읽는다.
app_version() {
    f="$REPO_DIR/package.json"
    if [ ! -f "$f" ]; then
        vf="$DEPLOY_DIR/IMAGE_VERSION"
        if [ -s "$vf" ]; then
            tr -d ' \n' < "$vf"
            return 0
        fi
        echo "package.json·deploy/IMAGE_VERSION 둘 다 없음 — send_server.sh 로 다시 보내거나 env 의 *_IMAGE 에 태그를 명시하세요: itjari/backend:<버전>" >&2
        exit 1
    fi
    v=$(grep -m1 -E '"version"[[:space:]]*:' "$f" | sed -E 's/.*"version"[[:space:]]*:[[:space:]]*"([^"]+)".*/\1/')
    [ -n "$v" ] || { echo "package.json 에서 version 을 못 읽음" >&2; exit 1; }
    printf '%s' "$v"
}

# 운영 서버 SSH 목적지. SEND_HOST/SEND_PORT/SEND_PATH 로 override.
ssh_target() {
    case "$ENV_NAME" in
        prod)
            SSH_HOST="${SEND_HOST:-taewon@home.goldenmine.kr}"
            SSH_PORT="${SEND_PORT:-22}"
            SSH_PATH="${SEND_PATH:-/servers/it_jari}"
            ;;
        *) echo "ssh_target: local 은 서버가 아님" >&2; exit 2 ;;
    esac
}

image_tag() {
    # $1 = backend|frontend — env 파일의 *_IMAGE 값. 값에 ':' 이 없으면(repo 만) 태그를 붙인다:
    #   local → :local, prod → :<앱 버전> (backend·frontend 같은 버전으로 묶어 롤백 단위 통일)
    key=$(printf '%s' "$1" | tr '[:lower:]' '[:upper:]')_IMAGE
    value=$(env_value "$key")
    if [ -z "$value" ]; then
        echo "env 파일에 ${key} 가 없습니다: $ENV_FILE" >&2
        exit 1
    fi
    case "$value" in
        *:*)
            # env 에 태그를 고정하면 IMAGE_VERSION(새로 보낸 버전)보다 우선한다 — 롤백용. 잊고 두면 새 배포가 안 뜬다.
            if [ "$ENV_NAME" != local ] && [ -s "$DEPLOY_DIR/IMAGE_VERSION" ] \
                && [ "${value##*:}" != "$(tr -d ' \n' < "$DEPLOY_DIR/IMAGE_VERSION")" ]; then
                echo "주의: env ${key}=${value} 태그 고정 — 전송된 버전 $(tr -d ' \n' < "$DEPLOY_DIR/IMAGE_VERSION") 대신 이걸 띄운다 (새 버전을 쓰려면 env 에서 ':태그' 를 지우세요)" >&2
            fi
            printf '%s' "$value" ;;
        *)
            if [ "$ENV_NAME" = local ]; then printf '%s:local' "$value"
            else printf '%s:%s' "$value" "$(app_version)"; fi ;;
    esac
}
