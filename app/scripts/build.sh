#!/bin/sh
# 앱 빌드 — env 파일(env/<env>.json)의 API 주소를 넣어서.
#   ./scripts/build.sh prod apk           # 안드로이드 APK (릴리스)
#   ./scripts/build.sh prod appbundle     # 플레이 스토어용 AAB
#   ./scripts/build.sh prod ipa           # iOS (서명 설정 필요)
#   ./scripts/build.sh local apk          # 로컬 서버용 테스트 APK — http 라서 --debug 로 빌드해요
#   ./scripts/build.sh local ios --simulator
# 뒤 인자는 flutter build 로 그대로 넘겨요.
set -eu
cd "$(dirname "$0")/.."
ENV_NAME="${1:-}"
TARGET="${2:-}"
case "$ENV_NAME" in local | prod) ;; *) echo "사용법: $0 <local|prod> <apk|appbundle|ipa|ios> [flutter build 인자...]" >&2; exit 2 ;; esac
[ -n "$TARGET" ] || { echo "빌드 대상(apk|appbundle|ipa|ios)을 적어 주세요" >&2; exit 2; }
shift 2
[ -f "env/$ENV_NAME.json" ] || { echo "env/$ENV_NAME.json 이 없어요" >&2; exit 1; }

MODE=""
# 로컬 서버는 http — 안드로이드는 디버그 빌드에서만 http 를 허용해요 (android/app/src/debug/AndroidManifest.xml)
if [ "$ENV_NAME" = local ]; then
    case " $* " in *" --release "* | *" --profile "* | *" --debug "*) ;; *) MODE="--debug" ;; esac
fi

echo "[build] env=$ENV_NAME target=$TARGET $(grep -o '"API_BASE"[^,}]*' "env/$ENV_NAME.json")"
# shellcheck disable=SC2086
exec flutter build "$TARGET" $MODE --dart-define-from-file="env/$ENV_NAME.json" "$@"
