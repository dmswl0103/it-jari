// 로그인 — 웹·앱 모두 JWT.
//   access token  : HS256 JWT, 1시간. 요청마다 Authorization: Bearer <access>
//   refresh token : 무작위 문자열, 30일. DB(sessions)에는 SHA-256 만 저장하고, 쓸 때마다 새것으로 바꿔요(rotation).
//                   로그아웃·비밀번호 변경·탈퇴 때 지워서 바로 끊을 수 있어요.
import { createHash, randomBytes } from 'node:crypto';
import type { FastifyRequest } from 'fastify';
import type { AuthTokens, Role, User } from '../../../shared/domain.ts';
import { config } from '../config.ts';
import { iso, one, run, tx } from '../db.ts';
import { forbidden, HttpError } from './errors.ts';
import { signJwt, verifyJwt } from './jwt.ts';

export type SessionUser = User;

declare module 'fastify' {
  interface FastifyRequest {
    user: SessionUser | null;
    authError: 'expired' | 'invalid' | null;
  }
}

interface UserRow {
  id: number;
  email: string;
  name: string;
  role: Role;
  phone: string | null;
  created_at: Date;
}

export function toUser(r: UserRow): User {
  return { id: r.id, email: r.email, name: r.name, role: r.role, phone: r.phone, createdAt: iso(r.created_at)! };
}

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

function accessToken(user: { id: number; role: Role }): string {
  const now = Math.floor(Date.now() / 1000);
  return signJwt(
    { sub: String(user.id), role: user.role, iat: now, exp: now + config.jwt.accessTtlSec, iss: 'itjari', typ: 'access' },
    config.jwt.secret,
  );
}

/** 새 로그인: access + refresh 한 쌍 */
export async function issueTokens(user: { id: number; role: Role }): Promise<AuthTokens> {
  const refreshToken = randomBytes(32).toString('base64url');
  await run('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)', [
    sha256(refreshToken),
    user.id,
    new Date(Date.now() + config.jwt.refreshTtlSec * 1000),
  ]);
  return { accessToken: accessToken(user), refreshToken, expiresIn: config.jwt.accessTtlSec };
}

/** refresh token 으로 새 한 쌍 받기. 쓴 refresh token 은 바로 지워요(한 번만 쓸 수 있어요). */
export async function rotateTokens(refreshToken: string): Promise<{ user: User; tokens: AuthTokens }> {
  const hash = sha256(refreshToken);
  const row = await tx(async (c) => {
    const r = await one<UserRow & { expires_at: Date }>(
      `SELECT u.id, u.email, u.name, u.role, u.phone, u.created_at, s.expires_at
         FROM sessions s JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = ? AND u.deleted_at IS NULL FOR UPDATE`,
      [hash],
      c,
    );
    await run('DELETE FROM sessions WHERE token_hash = ?', [hash], c);
    return r;
  });
  if (!row || row.expires_at.getTime() <= Date.now()) {
    throw new HttpError(401, 'refresh_invalid', '로그인이 만료됐어요. 다시 로그인해 주세요.');
  }
  return { user: toUser(row), tokens: await issueTokens(row) };
}

export async function revokeRefresh(refreshToken: string): Promise<void> {
  await run('DELETE FROM sessions WHERE token_hash = ?', [sha256(refreshToken)]);
}

export async function revokeAllSessions(userId: number): Promise<void> {
  await run('DELETE FROM sessions WHERE user_id = ?', [userId]);
}

function bearer(req: FastifyRequest): string | null {
  const h = req.headers.authorization;
  return h && h.startsWith('Bearer ') ? h.slice(7).trim() || null : null;
}

/**
 * 모든 요청 앞에서 access token 을 보고 req.user 를 채워요.
 * 역할·이름이 바뀌거나 탈퇴하면 바로 반영되도록 회원 행은 DB 에서 다시 읽어요(기본키 조회 한 번).
 */
export async function loadUser(req: FastifyRequest): Promise<void> {
  req.user = null;
  req.authError = null;
  const token = bearer(req);
  if (!token) return;
  const v = verifyJwt(token, config.jwt.secret);
  if (!v.ok) {
    req.authError = v.reason;
    return;
  }
  const row = await one<UserRow>(
    'SELECT id, email, name, role, phone, created_at FROM users WHERE id = ? AND deleted_at IS NULL',
    [Number(v.claims.sub)],
  );
  if (row) req.user = toUser(row);
  else req.authError = 'invalid';
}

export function requireUser(req: FastifyRequest): SessionUser {
  if (!req.user) {
    if (req.authError === 'expired') throw new HttpError(401, 'token_expired', '로그인이 만료됐어요.');
    throw new HttpError(401, 'login_required', '로그인이 필요해요.');
  }
  return req.user;
}

export function requireRole(req: FastifyRequest, ...roles: Role[]): SessionUser {
  const u = requireUser(req);
  if (!roles.includes(u.role)) throw forbidden();
  return u;
}

// 만료된 refresh token 정리 (6시간마다)
setInterval(() => {
  run('DELETE FROM sessions WHERE expires_at < NOW(3)').catch(() => {});
}, 6 * 60 * 60 * 1000).unref();
