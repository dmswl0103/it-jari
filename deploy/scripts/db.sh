#!/bin/sh
# 그 환경의 MySQL(db 컨테이너)에 mysql 클라이언트로 붙는다. 비밀번호는 화면·명령줄에 쓰지 않는다
# (컨테이너 안 환경변수 MYSQL_PASSWORD 등을 그 안에서 풀어 쓴다).
#
#   ./scripts/db.sh local                          # 대화형 mysql 셸 (DB_USER)
#   ./scripts/db.sh local --root                   # root 로
#   ./scripts/db.sh local -e "SELECT COUNT(*) FROM users"   # 쿼리 한 번 (표 형식)
#   ./scripts/db.sh local < 파일.sql               # SQL 파일 실행 / 덤프 복원
#   ./scripts/db.sh local --dump > dump.sql        # 전체 덤프 (뒤에 테이블 이름을 주면 그 테이블만)
#   ./scripts/db.sh prod ...                       # 개발 머신에서 — SSH 로 서버의 db.sh 를 대신 실행, yes 확인
set -eu
. "$(dirname "$0")/compose.sh"

resolve_env "${1:-}"
shift || true

# prod: 컨테이너는 서버에만 있다 → 서버에서 대신 실행 (인자는 그대로 전달)
if [ "$ENV_NAME" != local ] && [ "${ITJARI_ALLOW_REMOTE_ENV:-}" != 1 ]; then
    ssh_target
    quoted=""
    for a in "$@"; do quoted="$quoted '$(printf '%s' "$a" | sed "s/'/'\\\\''/g")'"; done
    tty_flag=-t; [ -t 0 ] || tty_flag=-T
    exec ssh $tty_flag -p "$SSH_PORT" "$SSH_HOST" \
        "export PATH=\$PATH:/usr/local/bin ITJARI_ALLOW_REMOTE_ENV=1 DB_SH_YES=${DB_SH_YES:-}; cd '$SSH_PATH/deploy' && ./scripts/db.sh $ENV_NAME$quoted"
fi

AS_ROOT=0
MODE=shell
SQL=""
while [ $# -gt 0 ]; do
    case "$1" in
        --root) AS_ROOT=1; shift ;;
        -e) [ $# -ge 2 ] || { echo "-e 뒤에 SQL 이 필요합니다" >&2; exit 2; }; MODE=query; SQL=$2; shift 2 ;;
        --dump) MODE=dump; shift; break ;;
        -h | --help) sed -n '2,12p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
        *) echo "알 수 없는 인자: $1 (--help 참고)" >&2; exit 2 ;;
    esac
done
TABLES="$*"

if [ "$ENV_NAME" = prod ] && [ "$MODE" != dump ] && [ "${DB_SH_YES:-}" != 1 ]; then
    printf '운영 DB 입니다. 접속하려면 yes 입력: ' >&2
    if [ -t 0 ]; then read -r ok; elif (exec < /dev/tty) 2>/dev/null; then read -r ok < /dev/tty; else ok=""; fi
    [ "$ok" = yes ] || { echo "취소" >&2; exit 0; }
fi

# 대화형 셸은 터미널이 있을 때만. 파이프/리다이렉트 입력이면 배치 실행.
if [ "$MODE" = shell ] && [ ! -t 0 ]; then MODE=batch; fi

CHARSET=--default-character-set=utf8mb4
if [ "$AS_ROOT" = 1 ]; then
    CREDS='MYSQL_PWD="$MYSQL_ROOT_PASSWORD"; U=root'
else
    CREDS='MYSQL_PWD="$MYSQL_PASSWORD"; U="$MYSQL_USER"'
fi
case "$MODE" in
    shell) IN_CONTAINER="$CREDS; export MYSQL_PWD; exec mysql -u\"\$U\" $CHARSET \"\$MYSQL_DATABASE\"" ;;
    query | batch) IN_CONTAINER="$CREDS; export MYSQL_PWD; exec mysql -u\"\$U\" $CHARSET -t \"\$MYSQL_DATABASE\"" ;;
    dump) IN_CONTAINER="$CREDS; export MYSQL_PWD; exec mysqldump -u\"\$U\" $CHARSET --single-transaction --no-tablespaces \"\$MYSQL_DATABASE\" $TABLES" ;;
esac

compose ps --status running db < /dev/null 2>/dev/null | grep -q db || {
    echo "db 컨테이너가 실행 중이 아닙니다. 먼저 ./scripts/start.sh $ENV_NAME" >&2; exit 1; }

if [ "$MODE" = shell ]; then
    compose exec db sh -c "$IN_CONTAINER"
elif [ "$MODE" = query ]; then
    printf '%s\n' "$SQL" | compose exec -T db sh -c "$IN_CONTAINER"
else
    compose exec -T db sh -c "$IN_CONTAINER"
fi
