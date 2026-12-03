// 매물: 입력 검사, DB 행 ↔ API 모양 변환, 확인 표시 기본값.
import { z } from 'zod';
import {
  AREAS,
  CATEGORIES,
  HANDOVER_WHEN,
  LANDLORD_STATES,
  MODES,
  REVENUE_BANDS,
  REVENUE_DOCS,
  type Assets,
  type Category,
  type HandoverWhen,
  type LandlordState,
  type ListingInput,
  type ListingPrivate,
  type ListingPublic,
  type ListingStatus,
  type Mode,
  type MyListing,
  type PlaceInfo,
  type RevenueDocs,
  type RevenueYear,
  type Verification,
} from '../../../shared/domain.ts';
import { iso, json } from '../db.ts';

// ── 입력 검사 ──────────────────────────────────────────────────────────

const text = (max: number) => z.string().trim().max(max);
const manwon = z.number().int().min(0).max(1_000_000); // 만 원 (최대 100억)

export const listingInputSchema = z
  .object({
    alias: z.string().trim().min(2).max(30),
    category: z.enum(CATEGORIES),
    convertibleTo: z.array(z.enum(CATEGORIES)).min(1).max(4),
    years: z.number().int().min(0).max(100),
    area: z.string().refine((a) => AREAS.includes(a)),
    areaDetail: text(60),
    revenueBand: z.string().refine((b) => REVENUE_BANDS.includes(b)),
    modes: z.array(z.enum(MODES)).min(1).max(3),
    transferMin: manwon,
    transferMax: manwon,
    handoverWhen: z.enum(HANDOVER_WHEN),
    ownerNote: text(200),
    reason: text(2000),
    assets: z.object({ place: text(200), regulars: text(200), equipment: text(200), knowhow: text(200) }),
    allowedUse: text(200),
    revenue: z
      .array(z.object({ year: z.number().int().min(1990).max(2100), amount: manwon }))
      .max(5),
    deposit: manwon.nullable(),
    monthlyRent: manwon.nullable(),
    landlordState: z.enum(LANDLORD_STATES),
    landlordNote: text(300),
    revenueDocs: z.enum(REVENUE_DOCS),
  })
  .refine((v) => v.transferMin <= v.transferMax, { message: '양도대금 범위를 확인해 주세요.', path: ['transferMax'] });

const statusSchema = z.enum(['verified', 'stated', 'unknown']);

export const placeSchema = z.object({
  footTraffic: z.object({
    weekday: z.number().int().min(0),
    weekend: z.number().int().min(0),
    peak: text(60),
    status: statusSchema,
  }),
  nearby: z.object({
    sameCategory: z.number().int().min(0),
    marketDistanceM: z.number().int().min(0),
    busStopDistanceM: z.number().int().min(0),
    status: statusSchema,
  }),
  reviews: z.object({
    rating: z.number().min(0).max(5),
    count: z.number().int().min(0),
    tags: z.array(text(20)).max(8),
    status: statusSchema,
  }),
  summary: text(500),
});

export const verificationSchema = z.object({
  reason: statusSchema,
  assets: statusSchema,
  allowedUse: statusSchema,
  revenue: statusSchema,
  rent: statusSchema,
  landlord: statusSchema,
});

// ── 확인 표시 ──────────────────────────────────────────────────────────

/** 사장님이 쓴 값은 '사장님 말씀', 비어 있으면 '미확인'. */
export function defaultVerification(i: ListingInput): Verification {
  return {
    reason: i.reason ? 'stated' : 'unknown',
    assets: 'stated',
    allowedUse: i.allowedUse ? 'stated' : 'unknown',
    revenue: i.revenue.length ? 'stated' : 'unknown',
    rent: i.deposit !== null && i.monthlyRent !== null ? 'stated' : 'unknown',
    landlord: i.landlordState === 'not_yet' ? 'unknown' : 'stated',
  };
}

const fieldsOf: Record<keyof Verification, (keyof ListingInput)[]> = {
  reason: ['reason'],
  assets: ['assets'],
  allowedUse: ['allowedUse'],
  revenue: ['revenue'],
  rent: ['deposit', 'monthlyRent'],
  landlord: ['landlordState', 'landlordNote'],
};

/** 고친 항목만 기본값으로 되돌리고, 그대로인 항목은 관리자가 붙인 확인 표시를 지켜요. */
export function mergeVerification(prev: Verification, before: ListingInput, after: ListingInput): Verification {
  const fresh = defaultVerification(after);
  const out = { ...prev };
  for (const key of Object.keys(fieldsOf) as (keyof Verification)[]) {
    const changed = fieldsOf[key].some((f) => JSON.stringify(before[f]) !== JSON.stringify(after[f]));
    if (changed) out[key] = fresh[key];
  }
  return out;
}

// ── DB 행 ──────────────────────────────────────────────────────────────

export interface ListingRow {
  id: number;
  owner_id: number;
  status: ListingStatus;
  alias: string;
  category: Category;
  convertible_to: unknown;
  years: number;
  area: string;
  area_detail: string;
  revenue_band: string;
  modes: unknown;
  transfer_min: number;
  transfer_max: number;
  handover_when: HandoverWhen;
  owner_note: string;
  reason: string;
  assets: unknown;
  allowed_use: string;
  place: unknown;
  verification: unknown;
  revenue: unknown;
  deposit: number | null;
  monthly_rent: number | null;
  landlord_state: LandlordState;
  landlord_note: string;
  revenue_docs: RevenueDocs;
  featured_until: Date | null;
  view_count: number;
  reject_reason: string | null;
  approved_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export function rowToPublic(r: ListingRow): ListingPublic {
  return {
    id: r.id,
    alias: r.alias,
    category: r.category,
    convertibleTo: json<Category[]>(r.convertible_to),
    years: r.years,
    area: r.area,
    areaDetail: r.area_detail,
    revenueBand: r.revenue_band,
    modes: json<Mode[]>(r.modes),
    transferMin: r.transfer_min,
    transferMax: r.transfer_max,
    handoverWhen: r.handover_when,
    ownerNote: r.owner_note,
    reason: r.reason,
    assets: json<Assets>(r.assets),
    allowedUse: r.allowed_use,
    place: r.place ? json<PlaceInfo>(r.place) : null,
    verification: json<Verification>(r.verification),
    status: r.status,
    featured: !!r.featured_until && r.featured_until.getTime() > Date.now(),
    createdAt: iso(r.created_at)!,
    updatedAt: iso(r.updated_at)!,
  };
}

export function rowToPrivate(r: ListingRow): ListingPrivate {
  return {
    revenue: json<RevenueYear[]>(r.revenue),
    deposit: r.deposit,
    monthlyRent: r.monthly_rent,
    landlordState: r.landlord_state,
    landlordNote: r.landlord_note,
    revenueDocs: r.revenue_docs,
  };
}

export function rowToInput(r: ListingRow): ListingInput {
  const { id: _id, place: _p, verification: _v, status: _s, featured: _f, createdAt: _c, updatedAt: _u, ...pub } =
    rowToPublic(r);
  return { ...pub, ...rowToPrivate(r) };
}

export function rowToMine(r: ListingRow & { inquiry_count: number; pending_ad: number }): MyListing {
  return {
    ...rowToPublic(r),
    private: rowToPrivate(r),
    viewCount: r.view_count,
    inquiryCount: Number(r.inquiry_count),
    featuredUntil: iso(r.featured_until),
    pendingAd: Number(r.pending_ad) > 0,
    rejectReason: r.reject_reason,
  };
}

/** INSERT/UPDATE에 쓰는 칸 이름과 값 (순서 같게) */
export function inputColumns(i: ListingInput): [string[], (string | number | null)[]] {
  const cols: [string, string | number | null][] = [
    ['alias', i.alias],
    ['category', i.category],
    ['convertible_to', JSON.stringify(i.convertibleTo)],
    ['years', i.years],
    ['area', i.area],
    ['area_detail', i.areaDetail],
    ['revenue_band', i.revenueBand],
    ['modes', JSON.stringify(i.modes)],
    ['transfer_min', i.transferMin],
    ['transfer_max', i.transferMax],
    ['handover_when', i.handoverWhen],
    ['owner_note', i.ownerNote],
    ['reason', i.reason],
    ['assets', JSON.stringify(i.assets)],
    ['allowed_use', i.allowedUse],
    ['revenue', JSON.stringify(i.revenue)],
    ['deposit', i.deposit],
    ['monthly_rent', i.monthlyRent],
    ['landlord_state', i.landlordState],
    ['landlord_note', i.landlordNote],
    ['revenue_docs', i.revenueDocs],
  ];
  return [cols.map((c) => c[0]), cols.map((c) => c[1])];
}

/** 관리자 화면·내 매물 화면에서 같이 쓰는 SELECT (문의 수, 대기 중인 광고 신청 수 포함) */
export const MINE_SELECT = `
  SELECT l.*,
         (SELECT COUNT(*) FROM conversations c WHERE c.listing_id = l.id) AS inquiry_count,
         (SELECT COUNT(*) FROM ad_orders a WHERE a.listing_id = l.id AND a.status = 'requested') AS pending_ad
    FROM listings l`;
