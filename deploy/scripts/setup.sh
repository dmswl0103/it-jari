#!/bin/sh
# 배포 전 점검 — env 키. 값은 출력하지 않는다.
#
#   ./scripts/setup.sh            # env/*.env 전부
#   ./scripts/setup.sh prod       # env/prod.env 만
#
# 종료 코드: 필수(REQ) 항목이 하나라도 빠지면 1, 아니면 0. 선택(OPT) 항목은 경고만.
set -u

DEPLOY_DIR=$(cd "$(dirname "$0")/.." && pwd)
REPO_DIR=$(cd "$DEPLOY_DIR/.." && pwd)
ENV_FILTER="${1:-}"

FAIL=0
WARN=0

ok()   { printf '  \033[32mOK  \033[0m %s\n' "$1"; }
miss() { printf '  \033[31mMISS\033[0m %s — %s\n' "$1" "$2"; FAIL=1; }
warn() { printf '  \033[33mWARN\033[0m %s — %s\n' "$1" "$2"; WARN=1; }

env_value() { grep -E "^$2=" "$1" 2>/dev/null | tail -1 | cut -d= -f2-; }

# check_env <REQ|OPT> <file> <VAR> <없을 때 증상>
check_env() {
    level="$1"; file="$2"; var="$3"; why="$4"
    v=$(env_value "$file" "$var")
    case "$v" in
        ''|*'<'*'>'*|change-me*)
            if [ "$level" = REQ ]; then miss "$var" "$why"; else warn "$var" "$why"; fi ;;
        *) ok "$var" ;;
    esac
}

check_env_file() {
    envfile="$1"
    name=$(basename "$envfile" .env)
    echo
    echo "== deploy/env/$name.env"

    echo "-- DB"
    check_env REQ "$envfile" DB_PASSWORD "compose 기동 실패"
    check_env REQ "$envfile" DB_ROOT_PASSWORD "MySQL 컨테이너 기동 실패"
    if [ -n "$(env_value "$envfile" DB_PASSWORD)" ] \
        && [ "$(env_value "$envfile" DB_PASSWORD)" = "$(env_value "$envfile" DB_ROOT_PASSWORD)" ]; then
        warn "DB_PASSWORD == DB_ROOT_PASSWORD" "서로 다른 값 권장"
    fi

    echo "-- 이미지 / 포트"
    check_env REQ "$envfile" BACKEND_IMAGE  "compose 이미지 태그 없음"
    check_env REQ "$envfile" FRONTEND_IMAGE "compose 이미지 태그 없음"
    check_env REQ "$envfile" SERVER_PORT "backend 포트 (8787)"
    check_env OPT "$envfile" WEB_PORT "비우면 기본값 (prod 18081 / local 8088)"

    echo "-- 앱"
    check_env REQ "$envfile" JWT_SECRET "backend 기동 실패 — openssl rand -base64 48"
    jwt=$(env_value "$envfile" JWT_SECRET)
    if [ -n "$jwt" ] && [ "${#jwt}" -lt 32 ]; then miss "JWT_SECRET" "32자 이상이어야 함"; fi
    check_env OPT "$envfile" BANK_INFO "광고료·중개료 입금 안내가 '관리자가 따로 안내해요'로 나감"

    if [ "$name" = prod ]; then
        echo "-- prod 고정값"
        case "$jwt" in
            itjari-local-dev*) miss "JWT_SECRET" "개발용 값 그대로 — openssl rand -base64 48" ;;
        esac
        case "$(env_value "$envfile" DB_PASSWORD)" in
            itjari-dev*) miss "DB_PASSWORD" "개발용 값 그대로 — openssl rand -base64 24" ;;
        esac
        port=$(env_value "$envfile" WEB_PORT); port=${port:-18081}
        grep -q "127.0.0.1:$port" "$DEPLOY_DIR/nginx/it_jari.conf" && ok "nginx/it_jari.conf 포트 $port 일치" \
            || miss "WEB_PORT=$port" "deploy/nginx/it_jari.conf 의 proxy_pass 포트와 다름"
    fi
}

found=0
for envfile in "$DEPLOY_DIR"/env/*.env; do
    [ -f "$envfile" ] || continue
    name=$(basename "$envfile" .env)
    [ -n "$ENV_FILTER" ] && [ "$name" != "$ENV_FILTER" ] && continue
    found=1
    check_env_file "$envfile"
done
if [ -n "$ENV_FILTER" ] && [ "$found" = 0 ]; then
    echo
    miss "deploy/env/$ENV_FILTER.env" "cp env/$ENV_FILTER.env.example env/$ENV_FILTER.env"
fi

if [ -d "$REPO_DIR/.git" ]; then
    echo
    echo "== git 추적 검사 (env 실파일이 잡히면 안 된다)"
    tracked=$(cd "$REPO_DIR" && git ls-files deploy/env | grep -E '\.env$' || true)
    if [ -n "$tracked" ]; then
        miss "git 추적 중" "$(printf '%s' "$tracked" | tr '\n' ' ')"
    else
        ok "env 실파일 미추적"
    fi
fi

echo
if [ "$FAIL" = 1 ]; then
    echo "결과: 필수 항목 누락 — env/<env>.env.example 주석 참고"
    exit 1
elif [ "$WARN" = 1 ]; then
    echo "결과: 필수 OK, 선택 항목 일부 미설정"
else
    echo "결과: 전부 OK"
fi
