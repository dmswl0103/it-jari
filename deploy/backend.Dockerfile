# backend (Node + Fastify) — build context = 저장소 맨 위 (shared/ 포함)
# 빌드 없이 Node 가 .ts 를 바로 실행한다(타입 지우기, Node 22.18+). 의존성은 순수 JS 라
# 설치 단계는 빌드 머신 아키텍처로 돌리고(서버용 amd64 크로스빌드 때 qemu 회피) 결과만 옮긴다.

FROM --platform=$BUILDPLATFORM node:24-alpine AS deps
WORKDIR /app/server
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

FROM node:24-alpine
ENV NODE_ENV=production \
    PORT=8787
WORKDIR /app/server
COPY --from=deps /app/server/node_modules ./node_modules
COPY server/package.json ./
COPY shared /app/shared
COPY server/src ./src
COPY server/migrations ./migrations
COPY server/seed ./seed
USER node
EXPOSE 8787
HEALTHCHECK --interval=15s --timeout=5s --start-period=40s --retries=5 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/api/health" >/dev/null || exit 1
CMD ["node", "--disable-warning=ExperimentalWarning", "src/index.ts"]
