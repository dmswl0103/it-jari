// 회원가입·로그인(JWT)·토큰 갱신·내 정보·조건(선호) 저장·탈퇴
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  BUDGETS,
  RESIDENCES,
  WANT_CATEGORIES,
  WANT_MODES,
  type AuthResponse,
  type Preferences,
} from '../../../shared/domain.ts';
import { all, one, run, tx } from '../db.ts';
import { badRequest, conflict, HttpError } from '../lib/errors.ts';
import { DUMMY_HASH, hashPassword, verifyPassword } from '../lib/password.ts';
import { limit } from '../lib/rateLimit.ts';
import { issueTokens, requireUser, revokeAllSessions, revokeRefresh, rotateTokens, toUser } from '../lib/session.ts';

const passwordSchema = z
  .string()
  .min(8, '비밀번호는 8자 이상이어야 해요.')
  .max(72)
  .refine((p) => /[A-Za-z]/.test(p) && /\d/.test(p), '비밀번호에 영문과 숫자를 함께 넣어 주세요.');

const phoneSchema = z
  .string()
  .trim()
  .transform((s) => s.replace(/[^\d]/g, ''))
  .refine((s) => s === '' || /^01\d{8,9}$/.test(s), '휴대폰 번호를 확인해 주세요.')
  .transform((s) => (s === '' ? null : s));

const signupSchema = z.object({
  email: z.string().trim().toLowerCase().email('이메일 주소를 확인해 주세요.').max(190),
  password: passwordSchema,
  name: z.string().trim().min(1, '이름(닉네임)을 적어 주세요.').max(20),
  role: z.enum(['seeker', 'owner']),
  phone: phoneSchema.optional(),
  agreeTerms: z.literal(true, '이용약관에 동의해 주세요.'),
  agreePrivacy: z.literal(true, '개인정보 수집·이용에 동의해 주세요.'),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().max(190),
  password: z.string().max(200),
});

const prefsSchema = z.object({
  category: z.enum(WANT_CATEGORIES),
  mode: z.enum(WANT_MODES),
  budget: z.enum(BUDGETS),
  residence: z.enum(RESIDENCES),
});

interface UserRow {
  id: number;
  email: string;
  name: string;
  role: 'seeker' | 'owner' | 'admin';
  phone: string | null;
  created_at: Date;
  password_hash: string;
}

export default async function authRoutes(app: FastifyInstance) {
  app.post('/api/auth/signup', async (req): Promise<AuthResponse> => {
    limit(`signup:${req.ip}`, 10, 60 * 60 * 1000);
    const b = signupSchema.parse(req.body);
    const exists = await one('SELECT id FROM users WHERE email = ?', [b.email]);
    if (exists) throw conflict('이미 가입한 이메일이에요. 로그인해 주세요.', 'email_taken');

    const hash = await hashPassword(b.password);
    const res = await run(
      'INSERT INTO users (email, password_hash, name, phone, role, terms_agreed_at) VALUES (?, ?, ?, ?, ?, NOW(3))',
      [b.email, hash, b.name, b.phone ?? null, b.role],
    );
    const row = (await one<UserRow>('SELECT * FROM users WHERE id = ?', [res.insertId]))!;
    return { user: toUser(row), ...(await issueTokens(row)) };
  });

  app.post('/api/auth/login', async (req): Promise<AuthResponse> => {
    const b = loginSchema.parse(req.body);
    limit(`login:${req.ip}`, 20, 10 * 60 * 1000);
    limit(`login:${b.email}`, 10, 10 * 60 * 1000);

    const row = await one<UserRow>('SELECT * FROM users WHERE email = ? AND deleted_at IS NULL', [b.email]);
    const ok = await verifyPassword(b.password, row?.password_hash ?? DUMMY_HASH);
    if (!row || !ok) throw new HttpError(401, 'bad_credentials', '이메일이나 비밀번호가 맞지 않아요.');

    return { user: toUser(row), ...(await issueTokens(row)) };
  });

  /** access token 이 만료되면 refresh token 으로 새 한 쌍을 받아요. */
  app.post('/api/auth/refresh', async (req): Promise<AuthResponse> => {
    limit(`refresh:${req.ip}`, 60, 10 * 60 * 1000);
    const { refreshToken } = z.object({ refreshToken: z.string().min(10).max(200) }).parse(req.body);
    const { user, tokens } = await rotateTokens(refreshToken);
    return { user, ...tokens };
  });

  /** 이 기기의 refresh token 을 지워요. (access token 은 짧아서 곧 만료돼요) */
  app.post('/api/auth/logout', async (req) => {
    const { refreshToken } = z.object({ refreshToken: z.string().max(200).optional() }).parse(req.body ?? {});
    if (refreshToken) await revokeRefresh(refreshToken);
    return { ok: true };
  });

  /** 로그인 상태 + 안 읽은 메시지 수 */
  app.get('/api/me', async (req) => {
    if (!req.user) {
      // 만료된 토큰이면 401 → 화면이 refresh 로 새 토큰을 받아 다시 물어봐요.
      if (req.authError === 'expired') requireUser(req);
      return { user: null, unread: 0 };
    }
    return { user: req.user, unread: await unreadCount(req.user.id) };
  });

  app.patch('/api/me', async (req) => {
    const u = requireUser(req);
    const b = z
      .object({ name: z.string().trim().min(1).max(20).optional(), phone: phoneSchema.optional() })
      .parse(req.body);
    if (b.name !== undefined) await run('UPDATE users SET name = ? WHERE id = ?', [b.name, u.id]);
    if (b.phone !== undefined) await run('UPDATE users SET phone = ? WHERE id = ?', [b.phone, u.id]);
    const row = await one<UserRow>('SELECT * FROM users WHERE id = ?', [u.id]);
    return { user: toUser(row!) };
  });

  app.post('/api/me/password', async (req): Promise<AuthResponse> => {
    const u = requireUser(req);
    limit(`pw:${u.id}`, 5, 10 * 60 * 1000);
    const b = z.object({ current: z.string().max(200), next: passwordSchema }).parse(req.body);
    const row = await one<UserRow>('SELECT * FROM users WHERE id = ?', [u.id]);
    if (!row || !(await verifyPassword(b.current, row.password_hash))) {
      throw badRequest('지금 비밀번호가 맞지 않아요.', 'bad_password');
    }
    await run('UPDATE users SET password_hash = ? WHERE id = ?', [await hashPassword(b.next), u.id]);
    // 다른 기기의 로그인은 모두 끊고, 이 기기에는 새 토큰을 줘요.
    await revokeAllSessions(u.id);
    return { user: u, ...(await issueTokens(u)) };
  });

  /**
   * 회원 탈퇴 — 이름·연락처를 지우고 로그인할 수 없게 해요.
   * 대화·중개료 기록은 상대방과 정산 때문에 남기되, 누구인지 알 수 없게 바꿔요.
   */
  app.delete('/api/me', async (req) => {
    const u = requireUser(req);
    const b = z.object({ password: z.string().max(200) }).parse(req.body);
    const row = await one<UserRow>('SELECT * FROM users WHERE id = ?', [u.id]);
    if (!row || !(await verifyPassword(b.password, row.password_hash))) {
      throw badRequest('비밀번호가 맞지 않아요.', 'bad_password');
    }
    const open = await one<{ n: number }>(
      `SELECT COUNT(*) AS n FROM conversations
        WHERE (seeker_id = ? OR owner_id = ?) AND stage IN ('trial','contract')`,
      [u.id, u.id],
    );
    if (open && open.n > 0) {
      throw conflict('2주 체험이나 계약을 진행 중인 대화가 있어요. 먼저 마무리하거나 그만두기를 눌러 주세요.');
    }
    await tx(async (c) => {
      await run(
        `UPDATE users SET email = CONCAT('deleted-', id, '@deleted.invalid'), name = '탈퇴한 회원', phone = NULL,
                password_hash = '!', deleted_at = NOW(3) WHERE id = ?`,
        [u.id],
        c,
      );
      await run(`UPDATE listings SET status = 'closed' WHERE owner_id = ? AND status <> 'closed'`, [u.id], c);
      await run(
        `UPDATE conversations SET stage = 'cancelled' WHERE (seeker_id = ? OR owner_id = ?) AND stage <> 'done'`,
        [u.id, u.id],
        c,
      );
      await run('DELETE FROM preferences WHERE user_id = ?', [u.id], c);
      await run('DELETE FROM sessions WHERE user_id = ?', [u.id], c);
    });
    return { ok: true };
  });

  app.get('/api/me/preferences', async (req) => {
    const u = requireUser(req);
    const row = await one<Preferences>(
      'SELECT category, mode, budget, residence FROM preferences WHERE user_id = ?',
      [u.id],
    );
    return { preferences: row ?? null };
  });

  app.put('/api/me/preferences', async (req) => {
    const u = requireUser(req);
    const p = prefsSchema.parse(req.body);
    await run(
      `INSERT INTO preferences (user_id, category, mode, budget, residence) VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE category = VALUES(category), mode = VALUES(mode),
                               budget = VALUES(budget), residence = VALUES(residence)`,
      [u.id, p.category, p.mode, p.budget, p.residence],
    );
    return { preferences: p };
  });
}

export async function unreadCount(userId: number): Promise<number> {
  const rows = await all<{ n: number }>(
    `SELECT COUNT(*) AS n
       FROM conversations c
       JOIN messages m ON m.conversation_id = c.id
      WHERE (c.seeker_id = ? AND m.id > c.seeker_read_id OR c.owner_id = ? AND m.id > c.owner_read_id)
        AND (m.sender_id IS NULL OR m.sender_id <> ?)`,
    [userId, userId, userId],
  );
  return Number(rows[0]?.n ?? 0);
}
