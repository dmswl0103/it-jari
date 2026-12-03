# 잇-자리

> 은퇴하는 가게의 자리와 단골을 이어받아 시작하세요.

팀 인잇(인천대학교). 강화군에서 은퇴하려는 사장님의 가게(자리·단골·설비·방식)를 청년이 이어받도록 연결하는 플랫폼이에요.
웹과 앱(Flutter)이 같은 API를 써요.

- 운영 주소: `https://home.goldenmine.kr/it_jari/`
- 수익 모델: **중개료**(이어받기 성사 때 양도대금의 3%, 사장님·청년 각각, 최소 30만 원) + **상위 노출 광고료**(7일 3만 원 / 30일 9만 원).
  금액은 가정이에요. `shared/domain.ts` 의 `PRICING` 과 `app/lib/core/domain.dart` 를 같이 고치면 돼요(앱 테스트가 둘이 같은지 확인해요).
  결제는 아직 붙이지 않았어요. 신청·성사를 기록하고, 관리자가 입금을 확인해 상태를 바꿔요.

## 구조 (모노레포)

```
web/      React 19 + Vite + Tailwind  — 웹 화면 (/it_jari/)
app/      Flutter                     — 안드로이드·iOS 앱, 웹과 같은 기능
server/   Node 24 + Fastify + MySQL   — API (/it_jari/api), JWT 로그인, 실시간(SSE)
shared/   TypeScript                  — 웹·서버가 같이 쓰는 타입·요금 계산
deploy/   Docker Compose · nginx      — mysql · backend · frontend 컨테이너, 배포 스크립트
docs/     기획·명세
```

## 기능

| | 청년 | 사장님 | 관리자(코디네이터) |
|---|---|---|---|
| 회원 | 가입·로그인(JWT)·정보 수정·비밀번호 변경·탈퇴 | 같음 | 같음 |
| 매물 | 조건 4개 → 맞는 순서 추천, 이름 없는 요약 열람 | 가게 올리기·고치기·잠시 내리기·거래 끝내기 | 심사(승인·반려·내리기), 확인 표시, '자리와 평판' 작성 |
| 매칭·채팅 | 문의 → 실시간 대화, 정보 공개·2주 체험 요청 | 정보 공개 → 2주 체험 → 계약 → 성사(양도대금 입력) | — |
| 단계별 공개 | 매출·임대 조건은 사장님이 '정보 공개'를 누른 대화의 청년에게만 서버가 보내요 | | 전부 열람 |
| 수익 | 성사 시 중개료 안내 | 상위 노출 신청(입금 안내), 성사 시 중개료 | 광고 입금 확인 → 노출 시작, 중개료 청구·입금·면제, 매출 요약 |

## 처음 실행 (로컬)

필요한 것: Node 24, Docker, (앱) Flutter 3.44+

```bash
npm run setup                 # web·server 패키지 설치 + deploy/env/local.env 만들기
cd deploy && ./scripts/start.sh local && ./scripts/seed.sh local && cd ..
# → http://localhost:8088/it_jari/
```

### 테스트용 계정

`seed.sh local`(또는 `npm run seed`)이 만들어요. **로컬 전용**이고 운영 서버에는 없어요.

| 역할 | 아이디(이메일) | 비밀번호 | 로그인하면 |
|---|---|---|---|
| 청년 | `seeker@itjari.test` | `itjari1234` | 가게 찾기 · 문의 · 대화 |
| 사장님 | `owner@itjari.test` | `itjari1234` | 내 가게(예시 가게 4곳의 주인) · 상위 노출 · 대화 |
| 관리자 | `admin@itjari.test` | `itjari1234` | 아래 탭 **관리** (`#/admin`) — 매물 심사 · 광고 입금 확인 · 중개료 |

- 웹: http://localhost:8088/it_jari/#/login · 앱: 아래 탭 **로그인**
- 운영 관리자는 화면에서 가입한 뒤 `deploy/scripts/admin.sh prod grant <이메일>` 로 권한을 줘요.
- 자동 테스트(`test:api`, `test:e2e`)가 만드는 계정은 비밀번호가 `pass1234`예요.

### 코드를 고치며 개발할 때

DB만 도커로 띄워요.

```bash
deploy/scripts/start.sh local db         # MySQL → 127.0.0.1:3307
npm run seed                             # 처음 한 번
npm run dev:api                          # API → http://127.0.0.1:8787  (도커 backend 가 떠 있으면 먼저 멈추기)
npm run dev:web                          # 웹 → http://localhost:5173/it_jari/
cd app && ./scripts/run.sh local         # 앱 → 로컬 API(:8787) — iOS 127.0.0.1, 안드로이드 에뮬레이터 10.0.2.2
```

### 앱 환경 (local / prod)

API 주소는 `app/env/<env>.json` 으로 빌드할 때 넣어요 (`--dart-define-from-file`).

| env | 파일 | API |
|---|---|---|
| local | `app/env/local.json` | `http://127.0.0.1:8787/api` (안드로이드 에뮬레이터 `http://10.0.2.2:8787/api`) |
| prod | `app/env/prod.json` | `https://home.goldenmine.kr/it_jari/api` |

```bash
cd app
./scripts/run.sh local                    # 실행
./scripts/run.sh prod -d <기기id>
./scripts/build.sh prod apk               # 릴리스 APK
./scripts/build.sh prod appbundle         # 플레이 스토어용
./scripts/build.sh prod ipa               # iOS (서명 설정 필요)
./scripts/build.sh local apk              # 로컬 서버용 테스트 APK (http 라서 자동으로 --debug)
```

- env 파일 없이 `flutter run` 하면 디버그는 local, 릴리스는 prod 로 봐요.
- 실기기에서 로컬 서버에 붙으려면 `env/local.json` 의 주소를 내 컴퓨터 IP(예: `http://192.168.0.10:8787/api`)로 바꿔요.
- 운영 백엔드는 배포·nginx include 전에는 JSON 대신 기존 사이트 HTML이 와서 앱에 "서버 응답을 읽지 못했어요"가 떠요.

## 테스트

| 명령 | 무엇을 |
|---|---|
| `npm test` | 백엔드 단위 테스트 — 요금 계산, 단계, 비밀번호, JWT(위조·만료·alg none), 입력 검사, 확인 표시 |
| `npm run test:api` | API 통합 테스트(실제 HTTP) — 가입→등록→승인→문의→실시간 채팅→공개→체험→계약→성사→중개료→광고→토큰 갱신·폐기→탈퇴 |
| `API=http://127.0.0.1:8088/it_jari npm run test:api` | 같은 테스트를 프런트 컨테이너 nginx 경유로 (운영과 같은 경로) |
| `npm run test:e2e` | 웹 화면 E2E(Playwright) — 청년·사장님·관리자 세 브라우저로 전체 흐름, 가로 스크롤·콘솔 오류 확인 |
| `npm run test:app` | 앱 단위·위젯 테스트 + `shared/domain.ts` 와 값 동기화 확인 |
| `cd app && flutter test --dart-define-from-file=env/prod.json test/env_test.dart` | env 파일이 API 주소로 이어지는지 |
| `cd app && LIVE_API=http://127.0.0.1:8787/api flutter test test/live_api_test.dart` | 앱 클라이언트를 로컬 도커 API 에 실제로 붙여서 |

API·E2E·앱 실연동 테스트는 로컬 도커 스택 + 예시 데이터가 떠 있어야 해요.

## 배포

[deploy/README.md](deploy/README.md) — `send_server.sh prod` 로 이미지를 보내고 서버에서 `start.sh prod`. 서버 nginx 에는 include 한 줄만 추가해요.

## 보안 메모

- 로그인은 JWT(HS256, 1시간) + refresh token(30일, DB 에 해시만 저장, 쓸 때마다 교체). 비밀번호 변경·탈퇴·로그아웃 때 refresh token 폐기.
- 비밀번호는 scrypt 해시. 가입·로그인·메시지에 횟수 제한.
- 매출·임대 조건은 권한이 없으면 서버가 아예 보내지 않아요(화면에서 가리는 게 아니라).
- 웹은 토큰을 localStorage 에 둬요. 사용자 입력은 React 가 이스케이프하고 HTML 을 그대로 넣는 곳은 없어요.

## 출시 전에 확인할 것

- 중개료: 부동산 **임대차** 중개와 그 보수는 공인중개사만 받을 수 있어요(공인중개사법). 잇-자리 중개료는 영업 승계(권리금·설비·노하우) 매칭에 대한 것으로 두고, 임대차 계약은 제휴 공인중개사가 진행하는 구조예요. 출시 전에 법률 검토를 받아 주세요.
- 이용약관·개인정보처리방침은 초안이에요(`web/src/features/legal`, `app/lib/screens/legal.dart`).
- 결제(PG) 연동, 사진 업로드, 푸시 알림은 아직 없어요.
