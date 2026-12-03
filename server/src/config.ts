// 환경 변수 한곳에서 읽기. 기본값은 로컬 개발용이에요(docker compose의 mysql을 3307로 연 상태).

const env = process.env;

function num(v: string | undefined, fallback: number): number {
  const n = Number(v);
  return Number.isFinite(n) && v !== '' && v !== undefined ? n : fallback;
}

export const config = {
  isProd: env.NODE_ENV === 'production',
  host: env.HOST ?? '0.0.0.0',
  port: num(env.PORT, 8787),

  db: {
    host: env.DB_HOST ?? '127.0.0.1',
    port: num(env.DB_PORT, 3307),
    user: env.DB_USER ?? 'itjari',
    password: env.DB_PASSWORD ?? 'itjari-dev',
    database: env.DB_NAME ?? 'itjari',
  },

  jwt: {
    // HS256 서명 키. 운영은 반드시 env 로 (openssl rand -base64 48). 바꾸면 모두 다시 로그인해야 해요.
    secret: env.JWT_SECRET ?? 'itjari-local-dev-secret-change-me-in-prod-0123456789',
    accessTtlSec: num(env.JWT_ACCESS_TTL_SEC, 60 * 60), // 1시간
    refreshTtlSec: num(env.JWT_REFRESH_TTL_SEC, 30 * 24 * 60 * 60), // 30일
  },

  /** 횟수 제한 배수. 운영 1, 로컬 테스트처럼 한 IP 에서 가입을 많이 할 때만 키워요. */
  rateLimitScale: num(env.RATE_LIMIT_SCALE, 1),

  /** 광고료·중개료 입금 안내 문구 (예: "카카오뱅크 3333-00-0000000 팀인잇"). 비워 두면 "관리자가 안내해요". */
  bankInfo: env.BANK_INFO ?? '',
};

if (config.isProd && (!env.JWT_SECRET || env.JWT_SECRET.length < 32)) {
  throw new Error('운영 환경에는 32자 이상의 JWT_SECRET 이 필요해요 (openssl rand -base64 48).');
}
