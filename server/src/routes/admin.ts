// 관리자(코디네이터): 매물 심사·확인 표시, 광고 입금 확인, 중개료 정산, 회원·지표
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type {
  AdminListing,
  AdminSummary,
  AdminUser,
  AdOrder,
  AdPlan,
  AdStatus,
  FeeRecord,
  FeeStatus,
  ListingStatus,
  Payer,
  Role,
  Stage,
} from '../../../shared/domain.ts';
import { all, iso, one, run, tx } from '../db.ts';
import { badRequest, conflict, notFound } from '../lib/errors.ts';
import { MINE_SELECT, placeSchema, rowToMine, verificationSchema, type ListingRow } from '../lib/listings.ts';
import { requireRole } from '../lib/session.ts';

const idParam = z.object({ id: z.coerce.number().int().positive() });

type MineRow = ListingRow & {
  inquiry_count: number;
  pending_ad: number;
  owner_name: string;
  owner_email: string;
  owner_phone: string | null;
};

const ADMIN_LISTING_SELECT = MINE_SELECT.replace(
  'FROM listings l',
  `, u.name AS owner_name, u.email AS owner_email, u.phone AS owner_phone
     FROM listings l JOIN users u ON u.id = l.owner_id`,
);

const toAdminListing = (r: MineRow): AdminListing => ({
  ...rowToMine(r),
  owner: { id: r.owner_id, name: r.owner_name, email: r.owner_email, phone: r.owner_phone },
  approvedAt: iso(r.approved_at),
});

interface Tally {
  k: string;
  n: number;
}

function tally<K extends string>(rows: Tally[], keys: K[]): Record<K, number> {
  const out = Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>;
  for (const r of rows) if ((keys as string[]).includes(r.k)) out[r.k as K] = Number(r.n);
  return out;
}

/** 기간이 끝난 광고는 'expired'로 정리해요. */
async function expireAds(): Promise<void> {
  await run(`UPDATE ad_orders SET status = 'expired' WHERE status = 'active' AND ends_at < NOW(3)`);
}

export default async function adminRoutes(app: FastifyInstance) {
  app.addHook('preHandler', async (req) => {
    if (req.url.startsWith('/api/admin')) requireRole(req, 'admin');
  });

  app.get('/api/admin/summary', async (): Promise<AdminSummary> => {
    await expireAds();
    const users = await all<Tally>('SELECT role AS k, COUNT(*) AS n FROM users WHERE deleted_at IS NULL GROUP BY role');
    const listings = await all<Tally>('SELECT status AS k, COUNT(*) AS n FROM listings GROUP BY status');
    const convs = await all<Tally>('SELECT stage AS k, COUNT(*) AS n FROM conversations GROUP BY stage');
    const ads = await one<{ paid: number; open: number }>(
      `SELECT COALESCE(SUM(IF(status IN ('active','expired'), amount_won, 0)), 0) AS paid,
              COALESCE(SUM(status = 'requested'), 0) AS open
         FROM ad_orders`,
    );
    const fees = await one<{ paid: number; open: number; openCount: number }>(
      `SELECT COALESCE(SUM(IF(status = 'paid', amount_won, 0)), 0) AS paid,
              COALESCE(SUM(IF(status IN ('pending','invoiced'), amount_won, 0)), 0) AS open,
              COALESCE(SUM(status IN ('pending','invoiced')), 0) AS openCount
         FROM fee_records`,
    );
    const events = await all<{ event: string; count: number }>(
      'SELECT event, COUNT(*) AS count FROM track_events GROUP BY event ORDER BY count DESC',
    );

    const listingCounts = tally<ListingStatus>(listings, ['pending', 'active', 'paused', 'closed', 'rejected']);
    return {
      users: tally<Role>(users, ['seeker', 'owner', 'admin']),
      listings: listingCounts,
      conversations: tally<Stage>(convs, ['inquiry', 'disclosed', 'trial', 'contract', 'done', 'cancelled']),
      revenue: { adsPaidWon: Number(ads?.paid ?? 0), feesPaidWon: Number(fees?.paid ?? 0), feesOpenWon: Number(fees?.open ?? 0) },
      pending: { listings: listingCounts.pending, ads: Number(ads?.open ?? 0), fees: Number(fees?.openCount ?? 0) },
      events: events.map((e) => ({ event: e.event, count: Number(e.count) })),
    };
  });

  // ── 매물 ──

  app.get('/api/admin/listings', async (req) => {
    const { status } = z
      .object({ status: z.enum(['pending', 'active', 'paused', 'closed', 'rejected', 'all']).default('all') })
      .parse(req.query);
    const rows = await all<MineRow>(
      `${ADMIN_LISTING_SELECT} ${status === 'all' ? '' : 'WHERE l.status = ?'} ORDER BY l.updated_at DESC LIMIT 300`,
      status === 'all' ? [] : [status],
    );
    return { listings: rows.map(toAdminListing) };
  });

  app.get('/api/admin/listings/:id', async (req) => {
    const { id } = idParam.parse(req.params);
    const row = await one<MineRow>(`${ADMIN_LISTING_SELECT} WHERE l.id = ?`, [id]);
    if (!row) throw notFound('가게');
    return { listing: toAdminListing(row) };
  });

  /** 승인 → 목록에 올라가요 / 반려 → 사장님이 고쳐서 다시 낼 수 있어요 / 내리기 → 관리자가 강제로 내려요 */
  app.post('/api/admin/listings/:id/review', async (req) => {
    const { id } = idParam.parse(req.params);
    const b = z
      .object({ action: z.enum(['approve', 'reject', 'takedown']), reason: z.string().trim().max(300).optional() })
      .parse(req.body);
    const row = await one<ListingRow>('SELECT * FROM listings WHERE id = ?', [id]);
    if (!row) throw notFound('가게');

    if (b.action === 'approve') {
      if (!['pending', 'rejected', 'paused'].includes(row.status)) throw conflict('이미 올라가 있거나 끝난 가게예요.');
      await run(`UPDATE listings SET status = 'active', approved_at = COALESCE(approved_at, NOW(3)), reject_reason = NULL WHERE id = ?`, [id]);
    } else {
      if (!b.reason) throw badRequest('사장님께 보여 드릴 이유를 적어 주세요.');
      if (row.status === 'closed') throw conflict('이미 끝난 가게예요.');
      await run(`UPDATE listings SET status = ?, reject_reason = ? WHERE id = ?`, [
        b.action === 'reject' ? 'rejected' : 'paused',
        b.reason,
        id,
      ]);
    }
    return { ok: true };
  });

  /** 확인 표시와 '자리와 평판'(공공 데이터·지도 리뷰로 코디네이터가 작성) */
  app.put('/api/admin/listings/:id/verification', async (req) => {
    const { id } = idParam.parse(req.params);
    const b = z.object({ verification: verificationSchema, place: placeSchema.nullable() }).parse(req.body);
    const res = await run('UPDATE listings SET verification = ?, place = ? WHERE id = ?', [
      JSON.stringify(b.verification),
      b.place ? JSON.stringify(b.place) : null,
      id,
    ]);
    if (!res.affectedRows) throw notFound('가게');
    return { ok: true };
  });

  // ── 상위 노출 광고 ──

  app.get('/api/admin/ads', async () => {
    await expireAds();
    const rows = await all<{
      id: number;
      listing_id: number;
      alias: string;
      owner_name: string;
      owner_email: string;
      plan: AdPlan;
      days: number;
      amount_won: number;
      status: AdStatus;
      requested_at: Date;
      confirmed_at: Date | null;
      starts_at: Date | null;
      ends_at: Date | null;
      memo: string | null;
    }>(
      `SELECT a.*, l.alias, u.name AS owner_name, u.email AS owner_email
         FROM ad_orders a JOIN listings l ON l.id = a.listing_id JOIN users u ON u.id = a.owner_id
        ORDER BY a.status = 'requested' DESC, a.id DESC LIMIT 300`,
    );
    const orders: AdOrder[] = rows.map((r) => ({
      id: r.id,
      listingId: r.listing_id,
      listingAlias: r.alias,
      ownerName: r.owner_name,
      ownerEmail: r.owner_email,
      plan: r.plan,
      days: r.days,
      amountWon: r.amount_won,
      status: r.status,
      requestedAt: iso(r.requested_at)!,
      confirmedAt: iso(r.confirmed_at),
      startsAt: iso(r.starts_at),
      endsAt: iso(r.ends_at),
      memo: r.memo,
    }));
    return { orders };
  });

  /** 입금 확인 → 지금(또는 이미 하던 광고가 끝나는 때)부터 기간만큼 상위 노출 */
  app.post('/api/admin/ads/:id', async (req) => {
    const { id } = idParam.parse(req.params);
    const b = z.object({ action: z.enum(['confirm', 'cancel']), memo: z.string().trim().max(200).optional() }).parse(req.body);

    await tx(async (c) => {
      const order = await one<{ id: number; listing_id: number; days: number; status: AdStatus }>(
        'SELECT * FROM ad_orders WHERE id = ? FOR UPDATE',
        [id],
        c,
      );
      if (!order) throw notFound('광고 신청');
      if (order.status !== 'requested') throw conflict('이미 처리한 신청이에요.');

      if (b.action === 'cancel') {
        await run(`UPDATE ad_orders SET status = 'cancelled', memo = ? WHERE id = ?`, [b.memo ?? null, id], c);
        return;
      }
      const listing = await one<{ featured_until: Date | null }>(
        'SELECT featured_until FROM listings WHERE id = ? FOR UPDATE',
        [order.listing_id],
        c,
      );
      const now = Date.now();
      const start = new Date(Math.max(now, listing?.featured_until?.getTime() ?? 0));
      const end = new Date(start.getTime() + order.days * 24 * 60 * 60 * 1000);
      await run(
        `UPDATE ad_orders SET status = 'active', confirmed_at = NOW(3), starts_at = ?, ends_at = ?, memo = ? WHERE id = ?`,
        [start, end, b.memo ?? null, id],
        c,
      );
      await run('UPDATE listings SET featured_until = ? WHERE id = ?', [end, order.listing_id], c);
    });
    return { ok: true };
  });

  // ── 중개료 ──

  app.get('/api/admin/fees', async () => {
    const rows = await all<{
      id: number;
      conversation_id: number;
      listing_id: number;
      alias: string;
      payer: Payer;
      payer_name: string;
      payer_email: string;
      payer_phone: string | null;
      deal_price: number;
      rate_percent: number;
      amount_won: number;
      status: FeeStatus;
      memo: string | null;
      created_at: Date;
      paid_at: Date | null;
    }>(
      `SELECT f.*, l.alias, u.name AS payer_name, u.email AS payer_email, u.phone AS payer_phone
         FROM fee_records f JOIN listings l ON l.id = f.listing_id JOIN users u ON u.id = f.payer_id
        ORDER BY f.status IN ('pending','invoiced') DESC, f.id DESC LIMIT 300`,
    );
    const fees: FeeRecord[] = rows.map((r) => ({
      id: r.id,
      conversationId: r.conversation_id,
      listingId: r.listing_id,
      listingAlias: r.alias,
      payer: r.payer,
      payerName: r.payer_name,
      payerEmail: r.payer_email,
      payerPhone: r.payer_phone,
      dealPrice: r.deal_price,
      ratePercent: Number(r.rate_percent),
      amountWon: r.amount_won,
      status: r.status,
      memo: r.memo,
      createdAt: iso(r.created_at)!,
      paidAt: iso(r.paid_at),
    }));
    return { fees };
  });

  app.post('/api/admin/fees/:id', async (req) => {
    const { id } = idParam.parse(req.params);
    const b = z
      .object({
        status: z.enum(['pending', 'invoiced', 'paid', 'waived']),
        memo: z.string().trim().max(200).optional(),
      })
      .parse(req.body);
    const res = await run(
      `UPDATE fee_records SET status = ?, memo = COALESCE(?, memo),
              paid_at = IF(? = 'paid', COALESCE(paid_at, NOW(3)), NULL)
        WHERE id = ?`,
      [b.status, b.memo ?? null, b.status, id],
    );
    if (!res.affectedRows) throw notFound('중개료 기록');
    return { ok: true };
  });

  // ── 회원 ──

  app.get('/api/admin/users', async (req) => {
    const { q } = z.object({ q: z.string().trim().max(100).optional() }).parse(req.query);
    const like = q ? `%${q}%` : null;
    const rows = await all<{
      id: number;
      email: string;
      name: string;
      role: Role;
      phone: string | null;
      created_at: Date;
      listing_count: number;
      conversation_count: number;
    }>(
      `SELECT u.id, u.email, u.name, u.role, u.phone, u.created_at,
              (SELECT COUNT(*) FROM listings l WHERE l.owner_id = u.id) AS listing_count,
              (SELECT COUNT(*) FROM conversations c WHERE c.seeker_id = u.id OR c.owner_id = u.id) AS conversation_count
         FROM users u
        WHERE u.deleted_at IS NULL ${like ? 'AND (u.email LIKE ? OR u.name LIKE ?)' : ''}
        ORDER BY u.id DESC LIMIT 300`,
      like ? [like, like] : [],
    );
    const users: AdminUser[] = rows.map((r) => ({
      id: r.id,
      email: r.email,
      name: r.name,
      role: r.role,
      phone: r.phone,
      createdAt: iso(r.created_at)!,
      listingCount: Number(r.listing_count),
      conversationCount: Number(r.conversation_count),
    }));
    return { users };
  });
}
