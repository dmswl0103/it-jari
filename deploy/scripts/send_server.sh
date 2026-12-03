#!/bin/sh
# 이미지 빌드 후 운영 서버로 전송하고 서버에서 docker load 까지 한다.
# 컨테이너는 건드리지 않는다 — 교체는 서버에 들어가서 start.sh. 태그는 함께 보내는 deploy/IMAGE_VERSION.
#
#   ./scripts/send_server.sh prod
#   ./scripts/send_server.sh prod --no-build     # 빌드된 이미지 그대로 전송
#   ./scripts/send_server.sh prod --no-env       # 로컬 env/prod.env 는 보내지 않음 (서버 것 유지)
#   SEND_HOST=... SEND_PORT=... SEND_PATH=... ./scripts/send_server.sh prod
#   SEND_PLATFORM=linux/amd64 ./scripts/send_server.sh prod    # 빌드 플랫폼 강제 (기본: 서버 uname -m)
#
# 보내는 것: 이미지 2개(backend·frontend, docker save 스트림) + compose 파일 2개 + env + scripts
#            + nginx/it_jari.conf + README + IMAGE_VERSION  →  <SEND_PATH>/deploy
set -eu
. "$(dirname "$0")/compose.sh"

resolve_env "${1:-}"
shift || true

if [ "$ENV_NAME" = "local" ]; then
    echo "local 은 전송 대상이 아닙니다." >&2
    exit 2
fi

BUILD=1
SEND_ENV=1
for arg in "$@"; do
    case "$arg" in
        --no-build) BUILD="" ;;
        --env) SEND_ENV=1 ;;
        --no-env) SEND_ENV="" ;;
        *) echo "알 수 없는 옵션: $arg" >&2; exit 2 ;;
    esac
done

# 비밀번호가 비었거나 예시값이면 보내기 전에 멈춘다
"$DEPLOY_DIR/scripts/setup.sh" "$ENV_NAME" > /dev/null || {
    echo "env/$ENV_NAME.env 점검 실패 — ./scripts/setup.sh $ENV_NAME 로 확인하세요." >&2; exit 1; }

ssh_target
HOST=$SSH_HOST; PORT=$SSH_PORT; REMOTE_PATH=$SSH_PATH

BACKEND_IMAGE_TAG=$(image_tag backend)
FRONTEND_IMAGE_TAG=$(image_tag frontend)

# 이미지는 서버 CPU 아키텍처로 빌드해야 한다 (개발 맥 arm64 ≠ x86 리눅스 서버).
if [ -z "${SEND_PLATFORM:-}" ]; then
    remote_arch=$(ssh -p "$PORT" "$HOST" uname -m)
    case "$remote_arch" in
        x86_64 | amd64) SEND_PLATFORM=linux/amd64 ;;
        aarch64 | arm64) SEND_PLATFORM=linux/arm64 ;;
        *) echo "서버 아키텍처 판정 불가: $remote_arch — SEND_PLATFORM=linux/amd64 등으로 지정" >&2; exit 1 ;;
    esac
fi
echo "[build] 대상 플랫폼 $SEND_PLATFORM"
if [ -n "$BUILD" ]; then
    echo "[build] env=$ENV_NAME  backend=$BACKEND_IMAGE_TAG  frontend=$FRONTEND_IMAGE_TAG"
    DOCKER_DEFAULT_PLATFORM=$SEND_PLATFORM compose build backend frontend
fi

for tag in "$BACKEND_IMAGE_TAG" "$FRONTEND_IMAGE_TAG"; do
    if ! docker image inspect "$tag" > /dev/null 2>&1; then
        echo "이미지 없음: $tag" >&2
        exit 1
    fi
    img_platform=$(docker image inspect --format '{{.Os}}/{{.Architecture}}' "$tag")
    if [ "$img_platform" != "$SEND_PLATFORM" ]; then
        echo "이미지 플랫폼 불일치: $tag = $img_platform, 서버 = $SEND_PLATFORM" >&2
        echo "  --no-build 를 빼고 다시 빌드하세요 (서버용 플랫폼으로 빌드됨)." >&2
        exit 1
    fi
done

STAGE=$(mktemp -d)
trap 'rm -rf "$STAGE"' EXIT
STAGE_DIR="$STAGE/deploy"
mkdir -p "$STAGE_DIR/env" "$STAGE_DIR/scripts" "$STAGE_DIR/nginx"

app_version > "$STAGE_DIR/IMAGE_VERSION"
cp "$DEPLOY_DIR/docker-compose.yml" "$COMPOSE_OVERRIDE" "$STAGE_DIR/"
cp "$DEPLOY_DIR/env/$ENV_NAME.env.example" "$STAGE_DIR/env/"
if [ -n "$SEND_ENV" ]; then
    cp "$ENV_FILE" "$STAGE_DIR/env/$ENV_NAME.env"
    chmod 600 "$STAGE_DIR/env/$ENV_NAME.env"
    echo "[send] env/$ENV_NAME.env 포함 (서버 것을 덮어씀)"
fi
cp "$DEPLOY_DIR/scripts/"*.sh "$STAGE_DIR/scripts/"
cp "$DEPLOY_DIR/nginx/it_jari.conf" "$STAGE_DIR/nginx/"
cp "$DEPLOY_DIR/README.md" "$STAGE_DIR/"

echo "[send] $HOST:$REMOTE_PATH (port $PORT)"
ssh -p "$PORT" "$HOST" "mkdir -p '$REMOTE_PATH'"
echo "[send] 버전 $(app_version) — $BACKEND_IMAGE_TAG / $FRONTEND_IMAGE_TAG"
REMOTE_DOCKER="PATH=\$PATH:/usr/local/bin docker"
for tag in "$BACKEND_IMAGE_TAG" "$FRONTEND_IMAGE_TAG"; do
    echo "[load] $tag → 서버 docker load (스트리밍 — 실행 중 컨테이너는 그대로)"
    docker save "$tag" | gzip -1 | ssh -p "$PORT" "$HOST" "gunzip | $REMOTE_DOCKER load"
    if ! ssh -p "$PORT" "$HOST" "$REMOTE_DOCKER image inspect '$tag'" > /dev/null 2>&1; then
        echo "서버에 $tag 가 없습니다 — load 실패" >&2
        exit 1
    fi
done
echo "[send] compose·scripts·nginx·IMAGE_VERSION → $REMOTE_PATH/deploy"
set --
if tar --version 2>/dev/null | grep -q bsdtar; then
    set -- --no-xattrs --no-mac-metadata
fi
COPYFILE_DISABLE=1 tar "$@" -C "$STAGE" -cf - deploy | ssh -p "$PORT" "$HOST" "tar -C '$REMOTE_PATH' -xf -"

cat <<MSG

[send] 전송 + docker load 완료 ($BACKEND_IMAGE_TAG / $FRONTEND_IMAGE_TAG) — 컨테이너는 아직 이전 버전.

서버에서 교체:

  ssh -p $PORT $HOST
  cd $REMOTE_PATH/deploy && ITJARI_ALLOW_REMOTE_ENV=1 ./scripts/start.sh $ENV_NAME

$( [ -n "$SEND_ENV" ] && printf '  # env/%s.env 전송됨\n' "$ENV_NAME" || printf '  # 최초 1회: cp env/%s.env.example env/%s.env 후 값 채우기, ./scripts/setup.sh 로 점검\n' "$ENV_NAME" "$ENV_NAME" )
  # DB 스키마 변경(server/migrations)은 backend 가 뜰 때 자동 적용 — 큰 변경 전엔 ./scripts/db.sh prod --dump 로 백업
  # 롤백 = env 에 BACKEND_IMAGE=itjari/backend:<이전버전> (frontend 도) 고정 후 start.sh, 끝나면 ':태그' 제거
  # 최초 1회: 서버 nginx 에 deploy/nginx/it_jari.conf include (README "서버 nginx")
MSG
