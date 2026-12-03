// 백엔드 시작점: DB 연결을 기다리고 → 마이그레이션 → 서버 켜기
import { buildApp } from './app.ts';
import { config } from './config.ts';
import { migrate, pool, waitForDb } from './db.ts';

const app = await buildApp();
const log = (m: string) => app.log.info(m);

await waitForDb(log);
await migrate(log);
await app.listen({ host: config.host, port: config.port });

for (const sig of ['SIGINT', 'SIGTERM'] as const) {
  process.on(sig, async () => {
    log(`${sig} — 정리하고 끝낼게요`);
    await app.close();
    await pool.end();
    process.exit(0);
  });
}
