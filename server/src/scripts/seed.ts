// 개발용 예시 데이터: 사장님·청년·관리자 계정 하나씩 + 가상 가게 4곳(목록에 올라간 상태).
// 운영 서버에서는 실행되지 않아요. (--force 로만)
//   npm run seed            (server 폴더에서)
//   docker compose exec backend npm run seed -- --force   ← 운영에서 정말 필요할 때만
import { readFile } from 'node:fs/promises';
import type { Category, ListingInput, Mode, PlaceInfo, Status, Verification } from '../../../shared/domain.ts';
import { config } from '../config.ts';
import { migrate, one, pool, run, waitForDb } from '../db.ts';
import { inputColumns } from '../lib/listings.ts';
import { hashPassword } from '../lib/password.ts';

if (config.isProd && !process.argv.includes('--force')) {
  console.error('운영 환경에서는 예시 데이터를 넣지 않아요. 정말 넣으려면 --force 를 붙여 주세요.');
  process.exit(1);
}

interface SeedShop {
  alias: string;
  category: Category;
  convertibleTo: Category[];
  years: number;
  area: string;
  revenueBand: string;
  modes: Mode[];
  transferPriceRange: [number, number];
  ownerNote: string;
  reason: { text: string; status: Status };
  place: PlaceInfo;
  assets: ListingInput['assets'];
  allowedUse: { text: string; status: Status };
  locked: {
    revenue: { year: number; amount: number }[];
    trendNote: string;
    rent: { deposit: number; monthly: number; status: Status };
    landlord: { text: string; status: Status };
  };
}

const PASSWORD = 'itjari1234';
const log = (m: string) => console.log(m);

await waitForDb(log);
await migrate(log);

async function ensureUser(email: string, name: string, role: 'seeker' | 'owner' | 'admin'): Promise<number> {
  const found = await one<{ id: number }>('SELECT id FROM users WHERE email = ?', [email]);
  if (found) return found.id;
  const res = await run(
    'INSERT INTO users (email, password_hash, name, role, terms_agreed_at) VALUES (?, ?, ?, ?, NOW(3))',
    [email, await hashPassword(PASSWORD), name, role],
  );
  return res.insertId;
}

const ownerId = await ensureUser('owner@itjari.test', '예시 사장님', 'owner');
await ensureUser('seeker@itjari.test', '예시 청년', 'seeker');
await ensureUser('admin@itjari.test', '관리자', 'admin');

const shops = JSON.parse(await readFile(new URL('../../seed/shops.json', import.meta.url), 'utf8')) as SeedShop[];

for (const s of shops) {
  const exists = await one('SELECT id FROM listings WHERE alias = ? AND owner_id = ?', [s.alias, ownerId]);
  if (exists) continue;

  // "강화읍 풍물시장 근처" → 읍·면 / 자세한 범위로 나눠요.
  const [area, ...rest] = s.area.split(' ');
  const input: ListingInput = {
    alias: s.alias,
    category: s.category,
    convertibleTo: s.convertibleTo,
    years: s.years,
    area,
    areaDetail: rest.join(' '),
    revenueBand: s.revenueBand,
    modes: s.modes,
    transferMin: s.transferPriceRange[0],
    transferMax: s.transferPriceRange[1],
    handoverWhen: '1y',
    ownerNote: s.ownerNote,
    reason: s.reason.text,
    assets: s.assets,
    allowedUse: s.allowedUse.text,
    revenue: s.locked.revenue,
    deposit: s.locked.rent.status === 'unknown' ? null : s.locked.rent.deposit,
    monthlyRent: s.locked.rent.status === 'unknown' ? null : s.locked.rent.monthly,
    landlordState: s.locked.landlord.status === 'unknown' ? 'not_yet' : 'talked',
    landlordNote: s.locked.landlord.text,
    revenueDocs: 'yes',
  };
  const verification: Verification = {
    reason: s.reason.status,
    assets: 'stated',
    allowedUse: s.allowedUse.status,
    revenue: 'verified',
    rent: s.locked.rent.status,
    landlord: s.locked.landlord.status,
  };
  const [cols, vals] = inputColumns(input);
  await run(
    `INSERT INTO listings (owner_id, status, approved_at, verification, place, ${cols.join(', ')})
     VALUES (?, 'active', NOW(3), ?, ?, ${cols.map(() => '?').join(', ')})`,
    [ownerId, JSON.stringify(verification), JSON.stringify(s.place), ...vals],
  );
  log(`가게 추가: ${s.alias}`);
}

log(`\n예시 계정 (비밀번호 모두 ${PASSWORD})`);
log('  사장님  owner@itjari.test');
log('  청년    seeker@itjari.test');
log('  관리자  admin@itjari.test');
await pool.end();
