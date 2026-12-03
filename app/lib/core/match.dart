// 맞는 정도 계산 — 웹(web/src/lib/match.ts)과 같은 규칙.
//   업종 일치 40 · 잇는 방식 가능 30 · 예산 범위 안 20 · 기본 10 = 100점
import 'domain.dart';
import 'models.dart';

const budgetRange = {
  'low': (0, 1000),
  'mid': (1000, 3000),
  'high': (3000, 1 << 30),
};

const _toCategory = {'food': '음식점으로', 'cafe': '카페·디저트로', 'retail': '판매 가게로', 'stay': '숙박·체험으로'};

class MatchResult {
  final Listing listing;
  final int? score;
  final String? reason;
  MatchResult(this.listing, this.score, this.reason);
}

MatchResult scoreListing(Listing l, Preferences p) {
  var score = 10;
  final bool? modeOk = p.mode == 'unsure' ? null : l.modes.contains(p.mode);
  score += modeOk == null ? 15 : (modeOk ? 30 : 0);

  final canConvert = p.mode != 'keep' && (l.modes.contains('change') || l.modes.contains('placeOnly'));
  var hit = 'none';
  if (p.category == 'undecided') {
    hit = 'undecided';
  } else if (l.category == p.category) {
    hit = 'same';
  } else if (canConvert && l.convertibleTo.contains(p.category)) {
    hit = 'converted';
  }
  score += switch (hit) { 'same' => 40, 'converted' => 30, 'undecided' => 20, _ => 0 };

  final (bMin, bMax) = budgetRange[p.budget]!;
  final budgetOk = bMin < l.transferMax && l.transferMin < bMax;
  if (budgetOk) score += 20;

  String reason;
  if (hit == 'converted' && modeOk != false) {
    reason = '${_toCategory[p.category]} 바꿔 잇기가 가능한 자리예요';
  } else if (hit == 'same' && modeOk == true) {
    reason = '${categoryLabel[l.category]} 가게를 ${modeLabel[p.mode]} 이을 수 있어요';
  } else if (!budgetOk) {
    reason = '예상 양도대금이 준비한 돈과 차이가 있어요';
  } else if (modeOk == false) {
    reason = '${l.modes.map((m) => modeLabel[m]).join('·')} 잇기만 가능한 가게예요';
  } else {
    reason = '준비한 돈 안에서 시작할 수 있는 가게예요';
  }
  return MatchResult(l, score, reason);
}

/// 상위 노출(광고) 먼저, 그다음 점수 순, 같으면 업력이 긴 가게
List<MatchResult> rankListings(List<Listing> listings, Preferences? p) {
  final out = listings.map((l) => p == null ? MatchResult(l, null, null) : scoreListing(l, p)).toList();
  out.sort((a, b) {
    final f = (b.listing.featured ? 1 : 0) - (a.listing.featured ? 1 : 0);
    if (f != 0) return f;
    final s = (b.score ?? 0) - (a.score ?? 0);
    if (s != 0) return s;
    return b.listing.years - a.listing.years;
  });
  return out;
}
