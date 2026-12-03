// MySQL 연결과 마이그레이션.
import { readdir, readFile } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import mysql from 'mysql2/promise';
import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { config } from './config.ts';

// MySQL 8.4 기본 인증(caching_sha2_password)은 TLS 없이 첫 접속할 때 서버 공개키가 필요해요.
// DB 는 compose 내부 네트워크에만 있어서 공개키를 받아 쓰도록 허용해요 (ArcadeStat JDBC 의 allowPublicKeyRetrieval=true 와 같음).
const connOpts = { ...config.db, allowPublicKeyRetrieval: true } as const;

export const pool: Pool = mysql.createPool({
  ...connOpts,
  charset: 'utf8mb4',
  timezone: 'Z', // DB에는 UTC로 저장해요
  connectionLimit: 10,
  decimalNumbers: true,
  supportBigNumbers: true,
});

/** 트랜잭션 안에서도, 밖에서도 같은 함수로 쿼리하려고 둘 다 받아요. */
export type Db = Pool | PoolConnection;

type Param = string | number | boolean | Date | null | Buffer;

export async function all<T>(sql: string, params: Param[] = [], db: Db = pool): Promise<T[]> {
  const [rows] = await db.query<RowDataPacket[]>(sql, params);
  return rows as T[];
}

export async function one<T>(sql: string, params: Param[] = [], db: Db = pool): Promise<T | undefined> {
  const rows = await all<T>(sql, params, db);
  return rows[0];
}

export async function run(sql: string, params: Param[] = [], db: Db = pool): Promise<ResultSetHeader> {
  const [res] = await db.query<ResultSetHeader>(sql, params);
  return res;
}

export async function tx<T>(fn: (conn: PoolConnection) => Promise<T>): Promise<T> {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const out = await fn(conn);
    await conn.commit();
    return out;
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}

/** JSON 칸은 mysql2가 이미 객체로 바꿔 주지만, 혹시 문자열로 오면 직접 풀어요. */
export function json<T>(v: unknown): T {
  return (typeof v === 'string' ? JSON.parse(v) : v) as T;
}

export function iso(v: Date | string | null | undefined): string | null {
  if (!v) return null;
  return (v instanceof Date ? v : new Date(v)).toISOString();
}

/** MySQL 컨테이너가 막 켜졌을 때는 잠깐 연결이 안 돼요. 최대 60초 기다려요. */
export async function waitForDb(log: (msg: string) => void): Promise<void> {
  for (let i = 1; ; i++) {
    try {
      await pool.query('SELECT 1');
      return;
    } catch (e) {
      if (i >= 30) throw e;
      log(`DB 연결 대기 중… (${i}/30) ${(e as Error).message}`);
      await sleep(2000);
    }
  }
}

/** server/migrations/*.sql 을 이름 순서로, 아직 안 한 것만 실행해요. */
export async function migrate(log: (msg: string) => void): Promise<void> {
  const dir = new URL('../migrations/', import.meta.url);
  const files = (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort();

  const conn = await mysql.createConnection({ ...connOpts, charset: 'utf8mb4', timezone: 'Z', multipleStatements: true });
  try {
    await conn.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      name VARCHAR(190) PRIMARY KEY,
      applied_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
    ) DEFAULT CHARSET=utf8mb4`);
    const [rows] = await conn.query<RowDataPacket[]>('SELECT name FROM schema_migrations');
    const done = new Set(rows.map((r) => r.name as string));

    for (const f of files) {
      if (done.has(f)) continue;
      const sql = await readFile(new URL(f, dir), 'utf8');
      log(`마이그레이션 실행: ${f}`);
      await conn.query(sql);
      await conn.query('INSERT INTO schema_migrations (name) VALUES (?)', [f]);
    }
  } finally {
    await conn.end();
  }
}
