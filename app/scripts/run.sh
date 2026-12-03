#!/bin/sh
# 앱 실행 — env 파일(env/<env>.json)의 API 주소로.
#   ./scripts/run.sh local              # 로컬 도커 백엔드 (iOS 127.0.0.1 / 안드로이드 에뮬레이터 10.0.2.2 :8787)
#   ./scripts/run.sh prod               # 운영 API (https://home.goldenmine.kr/it_jari/api)
#   ./scripts/run.sh local -d <기기id>  # 뒤 인자는 flutter run 으로 그대로
set -eu
cd "$(dirname "$0")/.."
ENV_NAME="${1:-}"
case "$ENV_NAME" in local | prod) ;; *) echo "사용법: $0 <local|prod> [flutter run 인자...]" >&2; exit 2 ;; esac
shift
[ -f "env/$ENV_NAME.json" ] || { echo "env/$ENV_NAME.json 이 없어요" >&2; exit 1; }
exec flutter run --dart-define-from-file="env/$ENV_NAME.json" "$@"
