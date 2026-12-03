// 켜져 있는 백엔드에 실제 HTTP 요청을 보내 전체 흐름을 확인해요.
// 회원가입 → 가게 등록 → 관리자 승인 → 문의·채팅(실시간) → 정보 공개 → 체험 → 계약 → 성사(중개료) → 상위 노출 광고
//   (먼저 npm run seed 로 관리자 계정을 만들어 두세요)
//   API=http://127.0.0.1:8787 npm run smoke
import assert from 'node:assert/strict';
import type { ListingInput } from '../../../shared/domain.ts';

const API = process.env.API ?? 'http://127.0.0.1:8787';
const ADMIN = { email: process.env.SMOKE_ADMIN ?? 'admin@itjari.test', password: process.env.SMOKE_ADMIN_PW ?? 'itjari1234' };

class Client {
  access = '';
  refresh = '';
  name: string;
  constructor(name: string) {
    this.name = name;
  }
  get auth(): Record<string, string> {
    return this.access ? { authorization: `Bearer ${this.access}` } : {};
  }
  async req<T = Record<string, unknown>>(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
    const res = await fetch(`${API}${path}`, {
      method,
      headers: {
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
        ...this.auth,
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = (await res.json().catch(() => ({}))) as T;
    // 로그인·가입·갱신 응답이면 토큰을 챙겨요
    const t = data as { accessToken?: string; refreshToken?: string };
    if (res.ok && t.accessToken && t.refreshToken) {
      this.access = t.accessToken;
      this.refresh = t.refreshToken;
    }
    return { status: res.status, data };
  }
  async ok<T = Record<string, unknown>>(method: string, path: string, body?: unknown): Promise<T> {
    const r = await this.req<T>(method, path, body);
    assert.ok(r.status < 300, `${this.name} ${method} ${path} → ${r.status} ${JSON.stringify(r.data)}`);
    return r.data;
  }
}

let step = 0;
const pass = (msg: string) => console.log(`  ✓ ${++step}. ${msg}`);

const uniq = Date.now().toString(36);
const listingInput = (alias: string): ListingInput => ({
  alias,
  category: 'food',
  convertibleTo: ['food', 'cafe'],
  years: 20,
  area: '강화읍',
  areaDetail: '시장 근처',
  revenueBand: '1억~1억 5천만 원',
  modes: ['keep', 'change'],
  transferMin: 1500,
  transferMax: 2500,
  handoverWhen: '1y',
  ownerNote: '단골을 잘 부탁해요.',
  reason: '나이가 들어 쉬려고 해요.',
  assets: { place: '1층 10평', regulars: '단골 명단', equipment: '주방 설비', knowhow: '양념 배합' },
  allowedUse: '음식점·카페 가능',
  revenue: [
    { year: 2023, amount: 12000 },
    { year: 2024, amount: 11500 },
    { year: 2025, amount: 11000 },
  ],
  deposit: 2000,
  monthlyRent: 100,
  landlordState: 'talked',
  landlordNote: '건물주와 이야기했어요.',
  revenueDocs: 'yes',
});

type PubList = { listings: { id: number; featured: boolean }[] };

console.log(`잇자리 smoke test → ${API}`);

const anon = new Client('anon');
assert.equal((await anon.ok<{ ok: boolean }>('GET', '/api/health')).ok, true);
pass('health');

// 토큰 없이 / 엉터리 토큰으로는 막혀요.
assert.equal((await anon.req('GET', '/api/conversations')).status, 401);
const forged = await anon.req<{ error: string }>('GET', '/api/conversations', undefined, {
  authorization: 'Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiIxIn0.',
});
assert.equal(forged.status, 401);
pass('토큰 없음·위조 토큰(alg none) 401');

// ── 사장님 ──
const owner = new Client('owner');
await owner.ok('POST', '/api/auth/signup', {
  email: `owner-${uniq}@itjari.test`, password: 'pass1234', name: '김사장', role: 'owner', phone: '010-1234-5678',
  agreeTerms: true, agreePrivacy: true,
});
const dup = await new Client('dup').req('POST', '/api/auth/signup', {
  email: `owner-${uniq}@itjari.test`, password: 'pass1234', name: 'x', role: 'owner', agreeTerms: true, agreePrivacy: true,
});
assert.equal(dup.status, 409);
pass('사장님 회원가입 (같은 이메일 두 번은 409)');

const { id: listingId } = await owner.ok<{ id: number }>('POST', '/api/listings', listingInput(`테스트 국수집 ${uniq}`));
const { id: listing2 } = await owner.ok<{ id: number }>('POST', '/api/listings', listingInput(`테스트 빵집 ${uniq}`));
pass('가게 2곳 등록 (검토 대기)');

let pub = await anon.ok<PubList>('GET', '/api/listings');
assert.ok(!pub.listings.some((l) => l.id === listingId), '승인 전에는 목록에 없어야 해요');
pass('승인 전에는 공개 목록에 없음');

// ── 관리자 ──
const admin = new Client('admin');
await admin.ok('POST', '/api/auth/login', ADMIN);
await admin.ok('POST', `/api/admin/listings/${listingId}/review`, { action: 'approve' });
await admin.ok('POST', `/api/admin/listings/${listing2}/review`, { action: 'approve' });
const forbidden = await owner.req('GET', '/api/admin/summary');
assert.equal(forbidden.status, 403);
pass('관리자 승인 (사장님은 관리자 API 403)');

pub = await anon.ok<PubList>('GET', '/api/listings');
assert.ok(pub.listings.some((l) => l.id === listingId));
pass('승인 뒤 공개 목록에 보임');

// ── 청년 ──
const seeker = new Client('seeker');
await seeker.ok('POST', '/api/auth/signup', {
  email: `seeker-${uniq}@itjari.test`, password: 'pass1234', name: '이청년', role: 'seeker', agreeTerms: true, agreePrivacy: true,
});
await seeker.ok('PUT', '/api/me/preferences', { category: 'cafe', mode: 'change', budget: 'mid', residence: 'moving' });

let detail = await seeker.ok<{ listing: { private: unknown } }>('GET', `/api/listings/${listingId}`);
assert.equal(detail.listing.private, null, '문의 전에는 매출이 없어야 해요');
pass('청년 가입·조건 저장, 문의 전에는 매출·임대 조건이 내려오지 않음');

const ownerInquiry = await owner.req('POST', `/api/listings/${listingId}/conversations`, {});
assert.equal(ownerInquiry.status, 403);
const { id: convId } = await seeker.ok<{ id: number }>('POST', `/api/listings/${listingId}/conversations`, {
  message: '안녕하세요, 카페로 바꿔 잇고 싶어요.',
});
pass('청년 문의 → 대화방 생성 (사장님 계정은 문의 불가)');

// 실시간: 사장님이 SSE를 열어 두고, 청년이 메시지를 보내면 바로 와야 해요.
const sse = await fetch(`${API}/api/events`, { headers: owner.auth });
assert.equal(sse.status, 200);
const reader = sse.body!.getReader();
const got = (async () => {
  const dec = new TextDecoder();
  let buf = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return null;
    buf += dec.decode(value);
    if (buf.includes('실시간 확인')) return buf;
  }
})();
await new Promise((r) => setTimeout(r, 200));
await seeker.ok('POST', `/api/conversations/${convId}/messages`, { body: '실시간 확인 메시지예요' });
const streamed = await Promise.race([got, new Promise((r) => setTimeout(() => r(null), 3000))]);
assert.ok(streamed, 'SSE로 메시지를 받지 못했어요');
await reader.cancel();
pass('실시간(SSE)으로 사장님에게 메시지 도착');

let me = await owner.ok<{ unread: number }>('GET', '/api/me');
assert.ok(me.unread >= 3, `사장님 안 읽음 ${me.unread}`);
const conv = await owner.ok<{ conversation: { messages: { id: number }[]; counterpartName: string } }>(
  'GET', `/api/conversations/${convId}`,
);
assert.equal(conv.conversation.counterpartName, '이청년');
const sConv = await seeker.ok<{ conversation: { counterpartName: string } }>('GET', `/api/conversations/${convId}`);
assert.ok(sConv.conversation.counterpartName.endsWith('사장님'), '청년에게는 사장님 실명 대신 별칭이 보여야 해요');
await owner.ok('POST', `/api/conversations/${convId}/read`, { messageId: conv.conversation.messages.at(-1)!.id });
me = await owner.ok('GET', '/api/me');
assert.equal(me.unread, 0);
pass('안 읽음 수·읽음 처리, 청년에게는 사장님 이름 대신 별칭');

const stranger = new Client('stranger');
await stranger.ok('POST', '/api/auth/signup', {
  email: `stranger-${uniq}@itjari.test`, password: 'pass1234', name: '남', role: 'seeker', agreeTerms: true, agreePrivacy: true,
});
assert.equal((await stranger.req('GET', `/api/conversations/${convId}`)).status, 403);
pass('다른 사람 대화방은 403');

// ── 단계 ──
assert.equal((await seeker.req('POST', `/api/conversations/${convId}/actions`, { action: 'disclose' })).status, 403);
await seeker.ok('POST', `/api/conversations/${convId}/actions`, { action: 'request_disclose' });
await owner.ok('POST', `/api/conversations/${convId}/actions`, { action: 'disclose' });
detail = await seeker.ok('GET', `/api/listings/${listingId}`);
assert.ok(detail.listing.private, '정보 공개 뒤에는 매출이 보여야 해요');
detail = await stranger.ok('GET', `/api/listings/${listingId}`);
assert.equal(detail.listing.private, null);
pass('사장님이 정보 공개 → 그 청년에게만 매출·임대 조건 공개');

await seeker.ok('POST', `/api/conversations/${convId}/actions`, { action: 'request_trial' });
await owner.ok('POST', `/api/conversations/${convId}/actions`, { action: 'start_trial' });
await owner.ok('POST', `/api/conversations/${convId}/actions`, { action: 'start_contract' });
assert.equal(
  (await owner.req('POST', `/api/conversations/${convId}/actions`, { action: 'complete' })).status,
  400,
  '양도대금 없이 성사 불가',
);
await stranger.ok('POST', `/api/listings/${listingId}/conversations`, {});
await owner.ok('POST', `/api/conversations/${convId}/actions`, { action: 'complete', dealPrice: 2000 });
pass('2주 체험 → 계약 → 성사 (양도대금 2,000만 원)');

const fees = await admin.ok<{ fees: { conversationId: number; amountWon: number; payer: string; id: number }[] }>(
  'GET', '/api/admin/fees',
);
const mine = fees.fees.filter((f) => f.conversationId === convId);
assert.equal(mine.length, 2);
assert.ok(mine.every((f) => f.amountWon === 600_000), JSON.stringify(mine));
await admin.ok('POST', `/api/admin/fees/${mine[0].id}`, { status: 'paid' });
pass('중개료 기록 2건 (각 60만 원 = 2,000만 × 3%), 입금 확인 처리');

pub = await anon.ok<PubList>('GET', '/api/listings');
assert.ok(!pub.listings.some((l) => l.id === listingId), '성사된 가게는 목록에서 내려가야 해요');
const strangerConvs = await stranger.ok<{ conversations: { listingId: number; stage: string }[] }>('GET', '/api/conversations');
assert.equal(strangerConvs.conversations.find((c) => c.listingId === listingId)?.stage, 'cancelled');
pass('성사 뒤 가게는 목록에서 내려가고, 다른 청년의 대화는 마무리됨');

// ── 상위 노출 광고 ──
assert.equal((await owner.req('POST', `/api/listings/${listingId}/ads`, { plan: 'week' })).status, 400);
const ad = await owner.ok<{ id: number; amountWon: number }>('POST', `/api/listings/${listing2}/ads`, { plan: 'week' });
assert.equal(ad.amountWon, 30_000);
assert.equal((await owner.req('POST', `/api/listings/${listing2}/ads`, { plan: 'month' })).status, 409);
await admin.ok('POST', `/api/admin/ads/${ad.id}`, { action: 'confirm' });
pub = await anon.ok<PubList>('GET', '/api/listings');
assert.equal(pub.listings[0].featured, true);
assert.ok(pub.listings.find((l) => l.id === listing2)?.featured);
pass('상위 노출 신청 → 입금 확인 → 목록 맨 위 + 광고 표시');

const summary = await admin.ok<{ revenue: { adsPaidWon: number; feesPaidWon: number } }>('GET', '/api/admin/summary');
assert.ok(summary.revenue.adsPaidWon >= 30_000 && summary.revenue.feesPaidWon >= 600_000);
pass('관리자 요약에 광고료·중개료 매출 집계');

// 정리: 테스트용 광고 가게는 내려 둬요(다른 화면 확인에 방해되지 않게).
await owner.ok('POST', `/api/listings/${listing2}/status`, { status: 'closed' });

// refresh token 은 한 번만 쓸 수 있어요 (rotation)
const oldRefresh = seeker.refresh;
const oldAccess = seeker.access;
await seeker.ok('POST', '/api/auth/refresh', { refreshToken: oldRefresh });
assert.notEqual(seeker.refresh, oldRefresh);
assert.equal((await anon.req('POST', '/api/auth/refresh', { refreshToken: oldRefresh })).status, 401);
pass('refresh token 갱신·재사용 차단');

// 비밀번호를 바꾸면 다른 기기의 refresh token 은 모두 끊겨요
const otherDevice = seeker.refresh;
await seeker.ok('POST', '/api/me/password', { current: 'pass1234', next: 'pass5678' });
assert.equal((await anon.req('POST', '/api/auth/refresh', { refreshToken: otherDevice })).status, 401);
assert.equal((await new Client('x').req('POST', '/api/auth/login', { email: `seeker-${uniq}@itjari.test`, password: 'pass1234' })).status, 401);
pass('비밀번호 변경 → 다른 기기 로그아웃, 예전 비밀번호 거부');

await seeker.ok('POST', '/api/auth/logout', { refreshToken: seeker.refresh });
assert.equal((await anon.req('POST', '/api/auth/refresh', { refreshToken: seeker.refresh })).status, 401);
void oldAccess;
pass('로그아웃 → refresh token 폐기');

// 탈퇴: 로그인 불가, 대화 상대에게는 '탈퇴한 회원'
await stranger.ok('DELETE', '/api/me', { password: 'pass1234' });
assert.equal((await stranger.req('GET', '/api/me')).data.user, null);
assert.equal((await new Client('y').req('POST', '/api/auth/login', { email: `stranger-${uniq}@itjari.test`, password: 'pass1234' })).status, 401);
pass('회원 탈퇴 → 로그인 불가');

console.log(`\n모두 통과 (${step}개)`);
