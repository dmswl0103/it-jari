// 매물: 목록·상세(단계별 공개)·사장님의 등록/수정/상태 변경·상위 노출 신청
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { PRICING, stageAtLeast, type AdPlan, type ListingDetail, type Stage } from '../../../shared/domain.ts';
import { config } from '../config.ts';
import { all, iso, json, one, run } from '../db.ts';
import { badRequest, conflict, forbidden, notFound } from '../lib/errors.ts';
import {
  defaultVerification,
  inputColumns,
  listingInputSchema,
  mergeVerification,
  MINE_SELECT,
  rowToInput,
  rowToMine,
  rowToPrivate,
  rowToPublic,
  type ListingRow,
} from '../lib/listings.ts';
import { requireRole, requireUser } from '../lib/session.ts';

const idParam = z.object({ id: z.coerce.number().int().positive() });

export default async function listingRoutes(app: FastifyInstance) {
  /** 공개 목록 — 올라가 있는(active) 매물만, 이름 없는 요약. 순서는 화면에서 내 조건으로 다시 매겨요. */
  app.get('/api/listings', async () => {
    const rows = await all<ListingRow>(
      `SELECT * FROM listings WHERE status = 'active'
        ORDER BY (featured_until IS NOT NULL AND featured_until > NOW(3)) DESC, approved_at DESC`,
    );
    return { listings: rows.map(rowToPublic) };
  });

  /**
   * 상세. 비공개(매출·임대 조건)는 아래 경우에만 보내요.
   *  - 사장님 본인, 관리자
   *  - 사장님이 '정보 공개'를 누른 대화의 청년 (그만둔 대화는 다시 닫혀요)
   */
  app.get('/api/listings/:id', async (req): Promise<{ listing: ListingDetail }> => {
    const { id } = idParam.parse(req.params);
    const row = await one<ListingRow>('SELECT * FROM listings WHERE id = ?', [id]);
    if (!row) throw notFound('가게');

    const me = req.user;
    const isOwner = !!me && me.id === row.owner_id;
    const isAdmin = me?.role === 'admin';
    const conv = me
      ? await one<{ id: number; stage: Stage }>('SELECT id, stage FROM conversations WHERE listing_id = ? AND seeker_id = ?', [
          id,
          me.id,
        ])
      : undefined;

    // 내려간 매물은 사장님·관리자·이미 대화하던 사람만 볼 수 있어요.
    if (row.status !== 'active' && !isOwner && !isAdmin && !conv) throw notFound('가게');

    if (!isOwner) {
      run('UPDATE listings SET view_count = view_count + 1 WHERE id = ?', [id]).catch(() => {});
    }

    const canSeePrivate = isOwner || isAdmin || stageAtLeast(conv?.stage ?? null, 'disclosed');
    return {
      listing: {
        ...rowToPublic(row),
        private: canSeePrivate ? rowToPrivate(row) : null,
        viewer: { isOwner, isAdmin, conversationId: conv?.id ?? null, stage: conv?.stage ?? null },
      },
    };
  });

  // ── 사장님 ──

  app.get('/api/my/listings', async (req) => {
    const u = requireRole(req, 'owner', 'admin');
    const rows = await all<ListingRow & { inquiry_count: number; pending_ad: number }>(
      `${MINE_SELECT} WHERE l.owner_id = ? ORDER BY l.created_at DESC`,
      [u.id],
    );
    return { listings: rows.map(rowToMine) };
  });

  app.post('/api/listings', async (req) => {
    const u = requireRole(req, 'owner');
    const input = listingInputSchema.parse(req.body);
    const open = await one<{ n: number }>(
      `SELECT COUNT(*) AS n FROM listings WHERE owner_id = ? AND status IN ('pending','active','paused')`,
      [u.id],
    );
    if (open && open.n >= 5) throw conflict('한 계정으로 올릴 수 있는 가게는 5곳까지예요.');

    const [cols, vals] = inputColumns(input);
    const res = await run(
      `INSERT INTO listings (owner_id, status, verification, ${cols.join(', ')})
       VALUES (?, 'pending', ?, ${cols.map(() => '?').join(', ')})`,
      [u.id, JSON.stringify(defaultVerification(input)), ...vals],
    );
    return { id: res.insertId, status: 'pending' };
  });

  app.put('/api/listings/:id', async (req) => {
    const u = requireRole(req, 'owner');
    const { id } = idParam.parse(req.params);
    const row = await one<ListingRow>('SELECT * FROM listings WHERE id = ?', [id]);
    if (!row) throw notFound('가게');
    if (row.owner_id !== u.id) throw forbidden();
    if (row.status === 'closed') throw conflict('거래를 끝낸 가게는 고칠 수 없어요.');

    const input = listingInputSchema.parse(req.body);
    const verification = mergeVerification(json(row.verification), rowToInput(row), input);
    const [cols, vals] = inputColumns(input);
    // 반려된 매물은 고치면 다시 검토를 기다려요.
    const nextStatus = row.status === 'rejected' ? 'pending' : row.status;
    await run(
      `UPDATE listings SET ${cols.map((c) => `${c} = ?`).join(', ')}, verification = ?, status = ?, reject_reason = NULL
        WHERE id = ?`,
      [...vals, JSON.stringify(verification), nextStatus, id],
    );
    return { id, status: nextStatus };
  });

  /** 잠시 내리기 / 다시 올리기 / 거래 끝내기 */
  app.post('/api/listings/:id/status', async (req) => {
    const u = requireRole(req, 'owner');
    const { id } = idParam.parse(req.params);
    const { status } = z.object({ status: z.enum(['active', 'paused', 'closed']) }).parse(req.body);
    const row = await one<ListingRow>('SELECT * FROM listings WHERE id = ?', [id]);
    if (!row) throw notFound('가게');
    if (row.owner_id !== u.id) throw forbidden();

    const ok =
      (status === 'paused' && row.status === 'active') ||
      (status === 'active' && row.status === 'paused' && row.approved_at) ||
      (status === 'closed' && row.status !== 'closed');
    if (!ok) throw badRequest('지금 상태에서는 바꿀 수 없어요.');

    await run('UPDATE listings SET status = ? WHERE id = ?', [status, id]);
    return { id, status };
  });

  /** 상위 노출 신청 → 관리자가 입금을 확인하면 시작돼요. */
  app.post('/api/listings/:id/ads', async (req) => {
    const u = requireRole(req, 'owner');
    const { id } = idParam.parse(req.params);
    const { plan } = z.object({ plan: z.enum(Object.keys(PRICING.adPlans) as AdPlan[]) }).parse(req.body);
    const row = await one<ListingRow>('SELECT * FROM listings WHERE id = ?', [id]);
    if (!row) throw notFound('가게');
    if (row.owner_id !== u.id) throw forbidden();
    if (row.status !== 'active') throw badRequest('목록에 올라가 있는 가게만 상위 노출을 신청할 수 있어요.');
    const pending = await one('SELECT id FROM ad_orders WHERE listing_id = ? AND status = ?', [id, 'requested']);
    if (pending) throw conflict('입금 확인을 기다리는 신청이 이미 있어요.');

    const p = PRICING.adPlans[plan];
    const res = await run('INSERT INTO ad_orders (listing_id, owner_id, plan, days, amount_won) VALUES (?, ?, ?, ?, ?)', [
      id,
      u.id,
      plan,
      p.days,
      p.priceWon,
    ]);
    return { id: res.insertId, amountWon: p.priceWon, bankInfo: config.bankInfo || null };
  });

  app.get('/api/listings/:id/ads', async (req) => {
    const u = requireUser(req);
    const { id } = idParam.parse(req.params);
    const row = await one<{ owner_id: number }>('SELECT owner_id FROM listings WHERE id = ?', [id]);
    if (!row) throw notFound('가게');
    if (row.owner_id !== u.id && u.role !== 'admin') throw forbidden();
    const orders = await all<{
      id: number;
      plan: AdPlan;
      days: number;
      amount_won: number;
      status: string;
      requested_at: Date;
      starts_at: Date | null;
      ends_at: Date | null;
    }>('SELECT * FROM ad_orders WHERE listing_id = ? ORDER BY id DESC', [id]);
    return {
      bankInfo: config.bankInfo || null,
      orders: orders.map((o) => ({
        id: o.id,
        plan: o.plan,
        days: o.days,
        amountWon: o.amount_won,
        status: o.status === 'active' && o.ends_at && o.ends_at.getTime() < Date.now() ? 'expired' : o.status,
        requestedAt: iso(o.requested_at),
        startsAt: iso(o.starts_at),
        endsAt: iso(o.ends_at),
      })),
    };
  });
}
