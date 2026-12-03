// Fastify 앱 조립: 공통 검사(CSRF·로그인 확인), 오류 응답 모양, 라우트 등록
import Fastify, { type FastifyInstance } from 'fastify';
import { ZodError } from 'zod';
import { config } from './config.ts';
import { HttpError } from './lib/errors.ts';
import { loadUser } from './lib/session.ts';
import adminRoutes from './routes/admin.ts';
import authRoutes from './routes/auth.ts';
import conversationRoutes from './routes/conversations.ts';
import listingRoutes from './routes/listings.ts';
import miscRoutes from './routes/misc.ts';

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: { level: config.isProd ? 'info' : 'warn' },
    forceCloseConnections: true, // 끌 때 열린 실시간(SSE) 연결도 같이 닫아요
    trustProxy: true, // 우분투 nginx 뒤에 있어요 — X-Forwarded-For로 진짜 IP를 봐요
    bodyLimit: 256 * 1024,
  });

  app.decorateRequest('user', null);
  app.decorateRequest('authError', null);

  // 로그인은 JWT(Authorization: Bearer) 하나. 쿠키를 쓰지 않으니 CSRF 걱정이 없어요.
  app.addHook('onRequest', async (req) => {
    await loadUser(req);
  });

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof HttpError) {
      return reply.code(err.status).send({ error: err.code, message: err.message });
    }
    if (err instanceof ZodError) {
      const first = err.issues[0];
      // 직접 적어 둔 한국어 안내가 있으면 그걸, 없으면 어느 칸인지 알려 줘요.
      const custom = first && /[가-힣]/.test(first.message) ? first.message : null;
      return reply.code(400).send({
        error: 'invalid',
        message: custom ?? `입력값을 확인해 주세요${first?.path.length ? ` (${first.path.join('.')})` : ''}.`,
        issues: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    const status = (err as { statusCode?: number }).statusCode;
    if (status && status < 500) {
      return reply.code(status).send({ error: 'bad_request', message: '요청을 이해하지 못했어요.' });
    }
    req.log.error(err);
    return reply.code(500).send({ error: 'server', message: '잠시 문제가 생겼어요. 조금 뒤에 다시 해 주세요.' });
  });

  app.setNotFoundHandler((_req, reply) => {
    reply.code(404).send({ error: 'not_found', message: '없는 주소예요.' });
  });

  await app.register(authRoutes);
  await app.register(listingRoutes);
  await app.register(conversationRoutes);
  await app.register(adminRoutes);
  await app.register(miscRoutes);
  return app;
}
