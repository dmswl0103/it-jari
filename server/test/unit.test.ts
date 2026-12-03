// 단위 테스트 — DB 없이 도는 순수 로직 (요금 계산, 단계, 비밀번호, 입력 검사, 확인 표시).
//   cd server && npm test
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  brokerageFees,
  formatManwon,
  formatWon,
  PRICING,
  stageAtLeast,
  type ListingInput,
} from '../../shared/domain.ts';
import { defaultVerification, listingInputSchema, mergeVerification } from '../src/lib/listings.ts';
import { hashPassword, verifyPassword } from '../src/lib/password.ts';
import { limit } from '../src/lib/rateLimit.ts';

const base: ListingInput = {
  alias: '강화읍 떡집',
  category: 'food',
  convertibleTo: ['food', 'cafe'],
  years: 32,
  area: '강화읍',
  areaDetail: '풍물시장 근처',
  revenueBand: '1억~1억 5천만 원',
  modes: ['keep', 'change'],
  transferMin: 1500,
  transferMax: 2500,
  handoverWhen: '1y',
  ownerNote: '단골을 잘 부탁해요',
  reason: '손목이 안 좋아졌어요',
  assets: { place: '12평', regulars: '거래처 20곳', equipment: '떡 기계', knowhow: '배합' },
  allowedUse: '음식점·카페 가능',
  revenue: [{ year: 2025, amount: 12400 }],
  deposit: 3000,
  monthlyRent: 110,
  landlordState: 'talked',
  landlordNote: '같은 조건 가능',
  revenueDocs: 'yes',
};

describe('중개료 계산', () => {
  test('양도대금 × 요율, 쪽마다 한 줄', () => {
    const fees = brokerageFees(2000); // 2,000만 원
    assert.equal(fees.length, PRICING.brokerage.length);
    for (const f of fees) assert.equal(f.amountWon, 600_000); // 2천만 × 3%
    assert.deepEqual(fees.map((f) => f.payer).sort(), ['owner', 'seeker']);
  });

  test('최소 금액 보장', () => {
    for (const f of brokerageFees(100)) assert.equal(f.amountWon, 300_000); // 100만 × 3% = 3만 < 최소 30만
  });

  test('천 원 단위 반올림', () => {
    const [f] = brokerageFees(3333);
    assert.equal(f.amountWon % 1000, 0);
    assert.equal(f.amountWon, 1_000_000); // 3,333만 × 3% = 999,900 → 1,000,000
  });
});

describe('금액 표시', () => {
  test('만 원 단위', () => {
    assert.equal(formatManwon(30), '30만 원');
    assert.equal(formatManwon(3000), '3,000만 원');
    assert.equal(formatManwon(12400), '1억 2,400만 원');
    assert.equal(formatManwon(20000), '2억 원');
  });
  test('원 단위', () => {
    assert.equal(formatWon(30000), '3만 원');
    assert.equal(formatWon(125000), '12만 5,000원');
    assert.equal(formatWon(900), '900원');
  });
});

describe('대화 단계', () => {
  test('정보 공개 이후 단계만 매출을 볼 수 있음', () => {
    assert.equal(stageAtLeast('inquiry', 'disclosed'), false);
    assert.equal(stageAtLeast('disclosed', 'disclosed'), true);
    assert.equal(stageAtLeast('trial', 'disclosed'), true);
    assert.equal(stageAtLeast('done', 'disclosed'), true);
    assert.equal(stageAtLeast('cancelled', 'disclosed'), false);
    assert.equal(stageAtLeast(null, 'disclosed'), false);
  });
});

describe('비밀번호', () => {
  test('해시하고 맞는 비밀번호만 통과', async () => {
    const h = await hashPassword('pass1234');
    assert.match(h, /^scrypt\$/);
    assert.equal(await verifyPassword('pass1234', h), true);
    assert.equal(await verifyPassword('pass1235', h), false);
    assert.equal(await verifyPassword('pass1234', 'garbage'), false);
  });
  test('같은 비밀번호도 매번 다른 해시 (소금)', async () => {
    assert.notEqual(await hashPassword('same1234'), await hashPassword('same1234'));
  });
});

describe('매물 입력 검사', () => {
  test('정상 입력 통과', () => {
    assert.doesNotThrow(() => listingInputSchema.parse(base));
  });
  test('양도대금 최소 > 최대면 거부', () => {
    assert.throws(() => listingInputSchema.parse({ ...base, transferMin: 3000, transferMax: 1000 }));
  });
  test('없는 읍·면, 없는 매출 구간 거부', () => {
    assert.throws(() => listingInputSchema.parse({ ...base, area: '서울시' }));
    assert.throws(() => listingInputSchema.parse({ ...base, revenueBand: '100억' }));
  });
  test('잇는 방식은 1개 이상', () => {
    assert.throws(() => listingInputSchema.parse({ ...base, modes: [] }));
  });
  test('별칭 앞뒤 공백 제거', () => {
    assert.equal(listingInputSchema.parse({ ...base, alias: '  떡집  ' }).alias, '떡집');
  });
});

describe('확인 표시', () => {
  test('사장님이 쓴 값은 사장님 말씀, 빈 값은 미확인', () => {
    const v = defaultVerification({ ...base, deposit: null, landlordState: 'not_yet', revenue: [] });
    assert.equal(v.reason, 'stated');
    assert.equal(v.rent, 'unknown');
    assert.equal(v.landlord, 'unknown');
    assert.equal(v.revenue, 'unknown');
  });

  test('고친 항목만 다시 사장님 말씀으로, 나머지는 관리자 확인 유지', () => {
    const verified = { reason: 'verified', assets: 'verified', allowedUse: 'verified', revenue: 'verified', rent: 'verified', landlord: 'verified' } as const;
    const after = { ...base, monthlyRent: 120 };
    const v = mergeVerification(verified, base, after);
    assert.equal(v.rent, 'stated');
    assert.equal(v.reason, 'verified');
    assert.equal(v.revenue, 'verified');
  });
});

describe('횟수 제한', () => {
  test('정해진 횟수를 넘으면 429', () => {
    const key = `t-${Math.random()}`;
    limit(key, 2, 1000);
    limit(key, 2, 1000);
    assert.throws(() => limit(key, 2, 1000), (e: { status?: number }) => e.status === 429);
  });
});

describe('JWT', async () => {
  const { signJwt, verifyJwt } = await import('../src/lib/jwt.ts');
  const secret = 'test-secret-0123456789-0123456789-abcd';
  const now = 1_800_000_000;
  const claims = { sub: '7', role: 'seeker', iat: now, exp: now + 3600, iss: 'itjari', typ: 'access' };

  test('서명한 토큰은 통과', () => {
    const v = verifyJwt(signJwt(claims, secret), secret, now + 10);
    assert.equal(v.ok, true);
    if (v.ok) assert.equal(v.claims.sub, '7');
  });
  test('만료되면 expired', () => {
    assert.deepEqual(verifyJwt(signJwt(claims, secret), secret, now + 3600), { ok: false, reason: 'expired' });
  });
  test('다른 키·변조·alg none 은 invalid', () => {
    const t = signJwt(claims, secret);
    assert.equal(verifyJwt(t, 'other-secret-xxxxxxxxxxxxxxxxxxxxxxxx', now).ok, false);
    const [h, , s] = t.split('.');
    const forgedBody = Buffer.from(JSON.stringify({ ...claims, role: 'admin' })).toString('base64url');
    assert.equal(verifyJwt(`${h}.${forgedBody}.${s}`, secret, now).ok, false);
    const none = Buffer.from(JSON.stringify({ alg: 'none' })).toString('base64url');
    assert.equal(verifyJwt(`${none}.${forgedBody}.`, secret, now).ok, false);
  });
  test('refresh 용도가 아닌 access 만 받음 (typ 검사)', () => {
    assert.equal(verifyJwt(signJwt({ ...claims, typ: 'refresh' }, secret), secret, now).ok, false);
  });
});
