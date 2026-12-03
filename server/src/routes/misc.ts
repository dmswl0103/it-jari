// 상태 확인, 실시간 알림(SSE), 클릭 기록
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { pool, run } from '../db.ts';
import { addClient, connectedCount } from '../lib/hub.ts';
import { limit } from '../lib/rateLimit.ts';
import { requireUser } from '../lib/session.ts';

/** 화면에서 보내도 되는 기록 이름. 개인정보는 payload에 넣지 않아요. */
const TRACK_EVENTS = [
  'match_submit',
  'shop_view',
  'inquiry_click',
  'signup_view',
  'signup_done',
  'listing_submit',
  'ad_view',
  'ad_request',
] as const;

export default async function miscRoutes(app: FastifyInstance) {
  app.get('/api/health', async () => {
    await pool.query('SELECT 1');
    return { ok: true, realtimeClients: connectedCount() };
  });

  /**
   * 로그인한 사람에게 새 메시지·단계 변경을 바로 보내요.
   * nginx에서 이 주소는 버퍼링을 꺼야 해요 (X-Accel-Buffering: no 로도 알려 줘요).
   */
  app.get('/api/events', async (req, reply) => {
    const u = requireUser(req);
    reply.hijack();
    const res = reply.raw;
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.write(`retry: 3000\ndata: ${JSON.stringify({ type: 'hello' })}\n\n`);

    const remove = addClient(u.id, res);
    const ping = setInterval(() => res.write(': ping\n\n'), 25_000);
    req.raw.on('close', () => {
      clearInterval(ping);
      remove();
    });
  });

  app.post('/api/track', async (req) => {
    limit(`track:${req.ip}`, 120, 60 * 1000);
    const b = z
      .object({
        event: z.enum(TRACK_EVENTS),
        payload: z.record(z.string(), z.union([z.string().max(100), z.number(), z.boolean(), z.null()])).optional(),
      })
      .parse(req.body);
    await run('INSERT INTO track_events (event, payload, user_id) VALUES (?, ?, ?)', [
      b.event,
      b.payload ? JSON.stringify(b.payload) : null,
      req.user?.id ?? null,
    ]);
    return { ok: true };
  });
}
