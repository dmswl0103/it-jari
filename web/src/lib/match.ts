// 맞는 정도 계산 — AI가 아니라 단순 규칙이에요.
//   업종 일치 40 · 잇는 방식 가능 30 · 예산 범위 안 20 · 기본 10  = 100점
//   "아직 못 정했어요" / "잘 모르겠어요"는 해당 항목 절반 점수.
//   바꿔 잇기·자리만 잇기로 원하는 업종이 들어갈 수 있으면 업종 점수 30점(그대로 일치보다 조금 낮게).
// 목록 순서: 상위 노출(광고) 가게가 먼저, 그 안에서도·밖에서도 점수 순.
import type { Category, ListingPublic, Preferences } from '@shared/domain';
import { categoryLabel, modeLabel } from '../data/labels';
import { budgetRange } from './preferences';

export interface MatchResult {
  listing: ListingPublic;
  score: number | null; // 조건이 없으면 null
  reason: string | null;
}

const toCategory: Record<Category, string> = {
  food: '음식점으로',
  cafe: '카페·디저트로',
  retail: '판매 가게로',
  stay: '숙박·체험으로',
};

const SCORE = { category: 40, categoryConverted: 30, mode: 30, budget: 20, base: 10 } as const;

function overlaps([aMin, aMax]: [number, number], [bMin, bMax]: [number, number]): boolean {
  return aMin < bMax && bMin < aMax;
}

export function scoreListing(l: ListingPublic, p: Preferences): MatchResult {
  let score = SCORE.base;

  const modeOk = p.mode === 'unsure' ? null : l.modes.includes(p.mode);
  score += modeOk === null ? SCORE.mode / 2 : modeOk ? SCORE.mode : 0;

  const canConvert = p.mode !== 'keep' && (l.modes.includes('change') || l.modes.includes('placeOnly'));
  let hit: 'same' | 'converted' | 'none' | 'undecided' = 'none';
  if (p.category === 'undecided') hit = 'undecided';
  else if (l.category === p.category) hit = 'same';
  else if (canConvert && l.convertibleTo.includes(p.category)) hit = 'converted';
  score += hit === 'same' ? SCORE.category : hit === 'converted' ? SCORE.categoryConverted : hit === 'undecided' ? SCORE.category / 2 : 0;

  const budgetOk = overlaps(budgetRange[p.budget], [l.transferMin, l.transferMax]);
  if (budgetOk) score += SCORE.budget;

  return { listing: l, score, reason: reasonOf(l, p, hit, modeOk, budgetOk) };
}

function reasonOf(
  l: ListingPublic,
  p: Preferences,
  hit: 'same' | 'converted' | 'none' | 'undecided',
  modeOk: boolean | null,
  budgetOk: boolean,
): string {
  if (hit === 'converted' && modeOk !== false) return `${toCategory[p.category as Category]} 바꿔 잇기가 가능한 자리예요`;
  if (hit === 'same' && modeOk) {
    return `${categoryLabel[l.category]} 가게를 ${modeLabel[p.mode as keyof typeof modeLabel]} 이을 수 있어요`;
  }
  if (!budgetOk) return '예상 양도대금이 준비한 돈과 차이가 있어요';
  if (modeOk === false) return `${l.modes.map((m) => modeLabel[m]).join('·')} 잇기만 가능한 가게예요`;
  return '준비한 돈 안에서 시작할 수 있는 가게예요';
}

export function rankListings(listings: ListingPublic[], p: Preferences | null): MatchResult[] {
  const results = listings.map((l) => (p ? scoreListing(l, p) : { listing: l, score: null, reason: null }));
  return results.sort(
    (a, b) =>
      Number(b.listing.featured) - Number(a.listing.featured) ||
      (b.score ?? 0) - (a.score ?? 0) ||
      b.listing.years - a.listing.years,
  );
}
