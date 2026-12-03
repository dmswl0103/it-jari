# deploy — docker compose

`db`(MySQL) + `backend`(Node) + `frontend`(nginx + 웹 빌드)를 환경별 Compose 구성으로 실행한다.
구조는 ArcadeStatBackend/deploy 와 같다 (`docker-compose.yml` + `docker-compose.<env>.yml` + `env/<env>.env` + `scripts/`).

```
db        mysql:8.4          호스트 포트 미노출 (local 만 127.0.0.1:3307 — npm 개발용)
backend   itjari/backend     :SERVER_PORT(8787)  Node 24 + Fastify. 기동 때 server/migrations/*.sql 자동 적용
frontend  itjari/frontend    :80 → 127.0.0.1:WEB_PORT  /it_jari/ 화면 + /it_jari/api/ → backend
```

바깥에서는 **서버(우분투)에 이미 깔린 nginx** 로만 들어온다:
`https://home.goldenmine.kr/it_jari/` → `127.0.0.1:18081`(frontend) → 컨테이너 nginx 가 `/it_jari/api/` 를 `backend:8787` 로.
backend·db 는 compose 네트워크 안에만 있다.

## env

| 파일 | 용도 |
|---|---|
| `env/local.env` | 개발 머신. `cp env/local.env.example env/local.env` 그대로 써도 됨 |
| `env/prod.env` | 운영. `cp env/prod.env.example env/prod.env` 후 `[입력 필요]` 채우기 (git 에 안 올라감) |

두 파일 모두 `SERVER_PORT=8787`. 운영 필수: `DB_PASSWORD`, `DB_ROOT_PASSWORD`, `JWT_SECRET`(32자 이상).
점검: `./scripts/setup.sh prod` (값은 출력하지 않음).

```bash
openssl rand -base64 24   # DB 비밀번호
openssl rand -base64 48   # JWT_SECRET
```

## 로컬

```bash
cd deploy
cp env/local.env.example env/local.env
./scripts/start.sh local          # 전체 빌드 + 기동 → http://localhost:8088/it_jari/
./scripts/seed.sh local           # 예시 계정 3개 + 가상 가게 4곳 (비밀번호 itjari1234)
./scripts/logs.sh local backend
./scripts/shutdown.sh local
```

DB 만 띄우고 코드를 바로 고치며 개발할 때: `./scripts/start.sh local db` → 저장소 맨 위에서 `npm run dev:api` + `npm run dev:web`
(backend 컨테이너가 떠 있으면 같은 8787 이라 먼저 `docker stop itjari-backend-local`).

## 운영 배포 (home.goldenmine.kr)

**개발 머신에서 직접 배포하지 않는다.** 이미지만 보내고, 서버에 들어가서 교체한다.

```bash
# 개발 머신
cd deploy
./scripts/setup.sh prod
./scripts/send_server.sh prod       # 서버 아키텍처로 빌드 → docker save | ssh docker load → compose·scripts·env 전송
                                    # 기본 목적지: taewon@home.goldenmine.kr:/servers/it_jari  (SEND_HOST/SEND_PORT/SEND_PATH 로 바꿈)

# 서버
ssh taewon@home.goldenmine.kr
cd /servers/it_jari/deploy && ITJARI_ALLOW_REMOTE_ENV=1 ./scripts/start.sh prod
```

- 이미지 태그 = 저장소 맨 위 `package.json` 의 `version` (서버에서는 함께 보낸 `deploy/IMAGE_VERSION`). 배포마다 version 을 올린다.
- 롤백: `env/prod.env` 에 `BACKEND_IMAGE=itjari/backend:<이전버전>` (frontend 도) 고정 → `start.sh prod` → 끝나면 `:태그` 제거.
- DB 스키마는 backend 가 뜰 때 `server/migrations/*.sql` 중 안 한 것만 적용한다. 큰 변경 전엔 백업: `./scripts/db.sh prod --dump > backup.sql`.

### 최초 1회 — 관리자 계정

화면에서 회원가입한 뒤:

```bash
./scripts/admin.sh prod grant you@example.com     # 개발 머신에서 (SSH 로 서버에서 실행됨)
```

## 서버 nginx (최초 1회)

운영 중인 nginx 다. 기존 설정은 **한 줄(include)만** 추가하고, `nginx -t` 가 통과할 때만 `reload` 한다.
`home.goldenmine.kr` 은 `arcadestat.app` 등과 같은 server 블록이라, snippet 안에서 Host 를 검사해 다른 도메인의 `/it_jari/` 는 404 를 준다.

```bash
# 서버에서
CONF=$(sudo grep -rl "home.goldenmine.kr" /etc/nginx/sites-enabled/ | head -1); echo "$CONF"
sudo cp "$CONF" ~/nginx-backup-$(date +%F-%H%M).conf                     # 1) 백업
sudo cp /servers/it_jari/deploy/nginx/it_jari.conf /etc/nginx/snippets/it_jari.conf   # 2) snippet
sudo nano "$CONF"
#   listen 443 ssl; server_name ... home.goldenmine.kr ...; 블록 안, client_max_body_size 줄 아래에:
#       include /etc/nginx/snippets/it_jari.conf;
sudo nginx -t && sudo systemctl reload nginx                               # 3) 검사 통과 시에만
curl -sI https://home.goldenmine.kr/it_jari/ | head -1                     # 200
curl -s  https://home.goldenmine.kr/it_jari/api/health                     # {"ok":true,...}
curl -sI https://arcadestat.app/it_jari/ | head -1                         # 404 (다른 도메인은 막힘)
```

되돌리기: include 줄을 지우고(또는 백업으로 덮고) `sudo nginx -t && sudo systemctl reload nginx`.

- snippet 은 `^~` 로 잡아서 같은 블록의 정규식 location 이 `/it_jari/` 를 가로채지 못한다.
- snippet 에는 `add_header` 가 없어 server 블록의 보안 헤더(HSTS 등)가 그대로 붙는다.
- 실시간 알림(SSE)은 backend 가 `X-Accel-Buffering: no` 를 보내고 25초마다 ping 해서 별도 설정이 필요 없다.
- `WEB_PORT` 를 바꾸면 snippet 의 `127.0.0.1:18081` 도 같이 바꾼다 (`setup.sh prod` 가 확인).

## DB

```bash
./scripts/db.sh local                                 # mysql 셸
./scripts/db.sh local -e "SELECT COUNT(*) FROM users"
./scripts/db.sh local --dump > dump.sql
./scripts/db.sh prod -e "..."                         # 개발 머신에서 — SSH 로 서버의 db 컨테이너, yes 확인
```

비밀번호는 컨테이너 안 환경변수로 풀어서 화면·명령줄에 나오지 않는다.

## 스크립트

| 스크립트 | 하는 일 |
|---|---|
| `start.sh <env> [서비스]` | 기동. local 은 빌드 포함, prod 는 전송받은 이미지로 (서버 위에서만) |
| `shutdown.sh <env>` | 정지 (DB 볼륨 유지) |
| `logs.sh <env> [서비스]` | 로그. prod 는 SSH 로 서버에서 |
| `send_server.sh prod [--no-build] [--no-env]` | 빌드 + 이미지·설정 전송 + 서버 docker load (컨테이너는 안 건드림) |
| `setup.sh [env]` | env 점검 |
| `db.sh <env> …` | DB 접속·쿼리·덤프 |
| `admin.sh <env> grant\|revoke\|list` | 관리자 권한 |
| `seed.sh local` | 예시 데이터 |
