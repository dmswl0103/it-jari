// 매칭과 채팅. 청년이 가게에 문의하면 대화방이 생기고, 단계(문의→정보 공개→2주 체험→계약→성사)를 함께 밟아요.
// 성사되면 중개료 기록이 생기고 가게는 목록에서 내려가요.
import type { FastifyInstance } from 'fastify';
import type { PoolConnection } from 'mysql2/promise';
import { z } from 'zod';
import {
  brokerageFees,
  formatManwon,
  type ConversationAction,
  type ConversationDetail,
  type ConversationSummary,
  type ListingStatus,
  type Message,
  type Stage,
} from '../../../shared/domain.ts';
import { all, iso, one, run, tx, type Db } from '../db.ts';
import { badRequest, conflict, forbidden, notFound } from '../lib/errors.ts';
import { publish } from '../lib/hub.ts';
import { limit } from '../lib/rateLimit.ts';
import { requireRole, requireUser, type SessionUser } from '../lib/session.ts';

const idParam = z.object({ id: z.coerce.number().int().positive() });
const bodySchema = z.string().trim().min(1, '내용을 적어 주세요.').max(2000, '2,000자까지 보낼 수 있어요.');

interface ConvRow {
  id: number;
  listing_id: number;
  seeker_id: number;
  owner_id: number;
  stage: Stage;
  deal_price: number | null;
  seeker_read_id: number;
  owner_read_id: number;
  last_message_at: Date | null;
  created_at: Date;
}

interface MsgRow {
  id: number;
  conversation_id: number;
  sender_id: number | null;
  kind: 'text' | 'system';
  body: string;
  created_at: Date;
}

const toMessage = (m: MsgRow): Message => ({
  id: Number(m.id),
  conversationId: m.conversation_id,
  senderId: m.sender_id,
  kind: m.kind,
  body: m.body,
  createdAt: iso(m.created_at)!,
});

/**
 * 메시지를 넣고 두 사람에게 실시간으로 알려요.
 * 시스템 메시지도 누른 사람을 sender_id로 남겨서, 내가 한 일은 '안 읽음'으로 세지 않아요.
 * 트랜잭션 안이면 알림은 커밋 뒤에 보내도록 메시지만 돌려줘요.
 */
async function addMessage(
  conv: Pick<ConvRow, 'id' | 'seeker_id' | 'owner_id'>,
  senderId: number | null,
  kind: 'text' | 'system',
  body: string,
  db?: Db,
): Promise<Message> {
  const res = await run('INSERT INTO messages (conversation_id, sender_id, kind, body) VALUES (?, ?, ?, ?)', [conv.id, senderId, kind, body], db);
  await run('UPDATE conversations SET last_message_at = NOW(3) WHERE id = ?', [conv.id], db);
  const row = await one<MsgRow>('SELECT * FROM messages WHERE id = ?', [res.insertId], db);
  return toMessage(row!);
}

async function loadConv(id: number, user: SessionUser, db?: Db): Promise<ConvRow> {
  const c = await one<ConvRow>('SELECT * FROM conversations WHERE id = ?', [id], db);
  if (!c) throw notFound('대화');
  if (c.seeker_id !== user.id && c.owner_id !== user.id) throw forbidden();
  return c;
}

const SUMMARY_SELECT = `
  SELECT c.*, l.alias AS listing_alias, l.status AS listing_status,
         IF(c.seeker_id = ?, 'seeker', 'owner') AS my_role,
         IF(c.seeker_id = ?, CONCAT(l.alias, ' 사장님'), su.name) AS counterpart_name,
         (SELECT m.body FROM messages m WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1) AS last_message,
         (SELECT COUNT(*) FROM messages m
           WHERE m.conversation_id = c.id
             AND m.id > IF(c.seeker_id = ?, c.seeker_read_id, c.owner_read_id)
             AND (m.sender_id IS NULL OR m.sender_id <> ?)) AS unread
    FROM conversations c
    JOIN listings l ON l.id = c.listing_id
    JOIN users su ON su.id = c.seeker_id`;

type SummaryRow = ConvRow & {
  listing_alias: string;
  listing_status: ListingStatus;
  my_role: 'owner' | 'seeker';
  counterpart_name: string;
  last_message: string | null;
  unread: number;
};

const toSummary = (r: SummaryRow): ConversationSummary => ({
  id: r.id,
  listingId: r.listing_id,
  listingAlias: r.listing_alias,
  stage: r.stage,
  myRole: r.my_role,
  counterpartName: r.counterpart_name,
  lastMessage: r.last_message,
  lastMessageAt: iso(r.last_message_at ?? r.created_at),
  unread: Number(r.unread),
});

// ── 단계 바꾸기 규칙 ──────────────────────────────────────────────────

interface Rule {
  by: 'owner' | 'seeker' | 'any';
  from: Stage[];
  to?: Stage;
  text: (who: string, dealPrice?: number) => string;
}

const RULES: Record<ConversationAction, Rule> = {
  request_disclose: {
    by: 'seeker',
    from: ['inquiry'],
    text: () => '매출과 임대 조건을 보여 달라고 부탁했어요. 사장님이 \'정보 공개\'를 누르면 리포트에서 볼 수 있어요.',
  },
  request_trial: {
    by: 'seeker',
    from: ['disclosed'],
    text: () => '2주 체험을 신청했어요. 날짜를 정해서 사장님이 \'2주 체험 시작\'을 눌러 주세요.',
  },
  disclose: {
    by: 'owner',
    from: ['inquiry'],
    to: 'disclosed',
    text: () => '사장님이 매출과 임대 조건을 공개했어요. 가게 리포트에서 볼 수 있어요.',
  },
  start_trial: {
    by: 'owner',
    from: ['disclosed'],
    to: 'trial',
    text: () => '2주 체험을 시작했어요. 같이 일해 보면서 남길 것과 바꿀 것을 정해요.',
  },
  start_contract: {
    by: 'owner',
    from: ['trial'],
    to: 'contract',
    text: () => '계약 단계로 넘어갔어요. 임대차 계약은 제휴 공인중개사가 진행해요.',
  },
  complete: {
    by: 'owner',
    from: ['contract'],
    to: 'done',
    text: (_w, price) =>
      `이어받기가 성사됐어요! 양도대금 ${formatManwon(price ?? 0)}. 잇-자리가 안착 6개월을 함께할게요.`,
  },
  cancel: {
    by: 'any',
    from: ['inquiry', 'disclosed', 'trial', 'contract'],
    to: 'cancelled',
    text: (who) => `${who}이 대화를 마쳤어요.`,
  },
};

export default async function conversationRoutes(app: FastifyInstance) {
  /** 청년이 가게에 문의 → 대화방 (이미 있으면 그 방) */
  app.post('/api/listings/:id/conversations', async (req) => {
    const u = requireRole(req, 'seeker');
    const { id } = idParam.parse(req.params);
    const { message } = z.object({ message: bodySchema.optional() }).parse(req.body ?? {});
    limit(`inquiry:${u.id}`, 20, 60 * 60 * 1000);

    const listing = await one<{ id: number; owner_id: number; status: ListingStatus; alias: string }>(
      'SELECT id, owner_id, status, alias FROM listings WHERE id = ?',
      [id],
    );
    if (!listing) throw notFound('가게');

    const existing = await one<ConvRow>('SELECT * FROM conversations WHERE listing_id = ? AND seeker_id = ?', [id, u.id]);
    if (existing && existing.stage !== 'cancelled') return { id: existing.id, created: false };
    if (listing.status !== 'active') throw conflict('지금은 문의를 받지 않는 가게예요.');

    const sent: Message[] = [];
    const convId = await tx(async (c) => {
      let conv: ConvRow;
      if (existing) {
        // 그만뒀던 대화를 다시 열어요.
        await run(`UPDATE conversations SET stage = 'inquiry', disclosed_at = NULL WHERE id = ?`, [existing.id], c);
        conv = existing;
      } else {
        const res = await run('INSERT INTO conversations (listing_id, seeker_id, owner_id) VALUES (?, ?, ?)', [id, u.id, listing.owner_id], c);
        conv = (await one<ConvRow>('SELECT * FROM conversations WHERE id = ?', [res.insertId], c))!;
      }
      sent.push(await addMessage(conv, u.id, 'system', `${u.name} 님이 '${listing.alias}'에 문의했어요.`, c));
      if (message) sent.push(await addMessage(conv, u.id, 'text', message, c));
      return conv.id;
    });
    for (const m of sent) publish([u.id, listing.owner_id], { type: 'message', message: m });
    return { id: convId, created: true };
  });

  app.get('/api/conversations', async (req) => {
    const u = requireUser(req);
    const rows = await all<SummaryRow>(
      `${SUMMARY_SELECT}
        WHERE c.seeker_id = ? OR c.owner_id = ?
        ORDER BY COALESCE(c.last_message_at, c.created_at) DESC
        LIMIT 200`,
      [u.id, u.id, u.id, u.id, u.id, u.id],
    );
    return { conversations: rows.map(toSummary) };
  });

  app.get('/api/conversations/:id', async (req): Promise<{ conversation: ConversationDetail }> => {
    const u = requireUser(req);
    const { id } = idParam.parse(req.params);
    const { before } = z.object({ before: z.coerce.number().int().positive().optional() }).parse(req.query);
    await loadConv(id, u);

    const row = (await one<SummaryRow>(`${SUMMARY_SELECT} WHERE c.id = ?`, [u.id, u.id, u.id, u.id, id]))!;
    const msgs = await all<MsgRow>(
      `SELECT * FROM (
         SELECT * FROM messages WHERE conversation_id = ? ${before ? 'AND id < ?' : ''} ORDER BY id DESC LIMIT 200
       ) t ORDER BY id ASC`,
      before ? [id, before] : [id],
    );
    return {
      conversation: {
        ...toSummary(row),
        listingStatus: row.listing_status,
        dealPrice: row.deal_price,
        messages: msgs.map(toMessage),
      },
    };
  });

  app.post('/api/conversations/:id/messages', async (req) => {
    const u = requireUser(req);
    const { id } = idParam.parse(req.params);
    const { body } = z.object({ body: bodySchema }).parse(req.body);
    limit(`msg:${u.id}`, 40, 60 * 1000);

    const conv = await loadConv(id, u);
    if (conv.stage === 'cancelled') throw conflict('끝난 대화에는 보낼 수 없어요.');
    const m = await addMessage(conv, u.id, 'text', body);
    await markRead(conv, u.id, m.id);
    publish([conv.seeker_id, conv.owner_id], { type: 'message', message: m });
    return { message: m };
  });

  app.post('/api/conversations/:id/read', async (req) => {
    const u = requireUser(req);
    const { id } = idParam.parse(req.params);
    const { messageId } = z.object({ messageId: z.number().int().min(0) }).parse(req.body);
    const conv = await loadConv(id, u);
    await markRead(conv, u.id, messageId);
    return { ok: true };
  });

  app.post('/api/conversations/:id/actions', async (req) => {
    const u = requireUser(req);
    const { id } = idParam.parse(req.params);
    const b = z
      .object({
        action: z.enum(Object.keys(RULES) as ConversationAction[]),
        dealPrice: z.number().int().min(1).max(1_000_000).optional(), // 만 원
      })
      .parse(req.body);
    limit(`action:${u.id}:${id}`, 10, 60 * 60 * 1000);

    const rule = RULES[b.action];
    const notices: { to: number[]; message: Message }[] = [];
    const stageEvents: { to: number[]; conversationId: number; stage: Stage }[] = [];

    await tx(async (c) => {
      // 같은 대화에 두 사람이 동시에 눌러도 꼬이지 않게 행을 잠가요.
      const conv = await one<ConvRow>('SELECT * FROM conversations WHERE id = ? FOR UPDATE', [id], c);
      if (!conv) throw notFound('대화');
      const myRole = conv.seeker_id === u.id ? 'seeker' : conv.owner_id === u.id ? 'owner' : null;
      if (!myRole) throw forbidden();
      if (rule.by !== 'any' && rule.by !== myRole) throw forbidden('이 단계는 상대방이 정해요.');
      if (!rule.from.includes(conv.stage)) throw conflict('이미 다른 단계로 넘어갔어요. 화면을 새로 고쳐 주세요.');
      if (b.action === 'complete' && !b.dealPrice) throw badRequest('최종 양도대금을 적어 주세요.');

      const who = myRole === 'owner' ? '사장님' : `${u.name} 님`;
      const parties = [conv.seeker_id, conv.owner_id];

      if (rule.to) {
        await run(
          `UPDATE conversations SET stage = ?,
                  disclosed_at = IF(? = 'disclosed', NOW(3), disclosed_at),
                  deal_price = COALESCE(?, deal_price)
            WHERE id = ?`,
          [rule.to, rule.to, b.action === 'complete' ? b.dealPrice! : null, id],
          c,
        );
        stageEvents.push({ to: parties, conversationId: id, stage: rule.to });
      }
      notices.push({ to: parties, message: await addMessage(conv, u.id, 'system', rule.text(who, b.dealPrice), c) });

      if (b.action === 'complete') {
        await completeDeal(c, conv, b.dealPrice!, notices, stageEvents);
      }
    });

    for (const n of notices) publish(n.to, { type: 'message', message: n.message });
    for (const s of stageEvents) publish(s.to, { type: 'conversation', conversationId: s.conversationId, stage: s.stage });
    return { ok: true, stage: rule.to ?? null };
  });
}

/** 성사: 중개료 기록 → 가게 내리기 → 같은 가게의 다른 대화는 마무리 */
async function completeDeal(
  c: PoolConnection,
  conv: ConvRow,
  dealPrice: number,
  notices: { to: number[]; message: Message }[],
  stageEvents: { to: number[]; conversationId: number; stage: Stage }[],
): Promise<void> {
  for (const fee of brokerageFees(dealPrice)) {
    await run(
      `INSERT INTO fee_records (conversation_id, listing_id, payer, payer_id, deal_price, rate_percent, amount_won)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [conv.id, conv.listing_id, fee.payer, fee.payer === 'owner' ? conv.owner_id : conv.seeker_id, dealPrice, fee.ratePercent, fee.amountWon],
      c,
    );
  }
  await run(`UPDATE listings SET status = 'closed' WHERE id = ?`, [conv.listing_id], c);

  const others = await all<ConvRow>(
    `SELECT * FROM conversations WHERE listing_id = ? AND id <> ? AND stage NOT IN ('done','cancelled')`,
    [conv.listing_id, conv.id],
    c,
  );
  for (const o of others) {
    await run(`UPDATE conversations SET stage = 'cancelled' WHERE id = ?`, [o.id], c);
    const m = await addMessage(o, null, 'system', '다른 분과 이어받기가 결정되어 이 대화는 마무리됐어요. 다른 가게도 찾아봐 주세요.', c);
    notices.push({ to: [o.seeker_id, o.owner_id], message: m });
    stageEvents.push({ to: [o.seeker_id, o.owner_id], conversationId: o.id, stage: 'cancelled' });
  }
}

async function markRead(conv: ConvRow, userId: number, messageId: number): Promise<void> {
  const col = conv.seeker_id === userId ? 'seeker_read_id' : 'owner_read_id';
  await run(
    `UPDATE conversations
        SET ${col} = GREATEST(${col}, LEAST(?, (SELECT COALESCE(MAX(id), 0) FROM messages WHERE conversation_id = ?)))
      WHERE id = ?`,
    [messageId, conv.id, conv.id],
  );
}
