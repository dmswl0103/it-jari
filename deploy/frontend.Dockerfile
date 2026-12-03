# frontend (Vite 정적 파일 + nginx) — build context = 저장소 맨 위
# 컨테이너 nginx 가 /it_jari/ 아래로 화면을 주고, /it_jari/api/ 는 compose 네트워크의 backend 로 넘긴다.
# 그래서 서버(우분투) nginx 는 /it_jari/ 하나만 이 컨테이너로 넘기면 된다.

# 정적 파일은 플랫폼 무관 — 빌드 머신 아키텍처로
FROM --platform=$BUILDPLATFORM node:24-slim AS build
WORKDIR /app
WORKDIR /app/web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY shared /app/shared
COPY web/index.html web/vite.config.ts web/tsconfig.json ./
COPY web/public ./public
COPY web/src ./src
RUN npm run build

FROM nginx:1.27-alpine
# 템플릿의 ${SERVER_PORT} 는 nginx 이미지가 기동 때 환경변수로 채운다 (compose 가 넘김)
ENV SERVER_PORT=8787
RUN rm -f /etc/nginx/conf.d/default.conf
COPY deploy/frontend.nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/web/dist /usr/share/nginx/html/it_jari
EXPOSE 80
HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=5 \
  CMD wget -qO- http://127.0.0.1/it_jari/ >/dev/null || exit 1
