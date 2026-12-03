// 잇자리 공용 규칙 — 저장소의 shared/domain.ts 를 Dart 로 옮긴 것.
// 값(지역, 매출 구간, 요금)이 바뀌면 shared/domain.ts 와 같이 고쳐요.
// test/domain_sync_test.dart 가 두 파일이 같은지 확인해요.

const areas = [
  '강화읍', '선원면', '불은면', '길상면', '화도면', '양도면', '내가면',
  '하점면', '양사면', '송해면', '교동면', '삼산면', '서도면',
];

const revenueBands = [
  '3천만 원 이하',
  '3천만~5천만 원',
  '5천만~8천만 원',
  '8천만~1억 원',
  '1억~1억 5천만 원',
  '1억 5천만~2억 원',
  '2억 원 이상',
];

const categories = ['food', 'cafe', 'retail', 'stay'];
const modes = ['keep', 'change', 'placeOnly'];
const handoverWhens = ['now', '1y', '3y', '5y'];
const landlordStates = ['agreed', 'talked', 'not_yet'];
const revenueDocsValues = ['yes', 'partial', 'hard'];
const stageFlow = ['inquiry', 'disclosed', 'trial', 'contract', 'done'];
const verifiableFields = ['reason', 'assets', 'allowedUse', 'revenue', 'rent', 'landlord'];

// ── 이름표 ──

const categoryLabel = {'food': '음식', 'cafe': '카페·디저트', 'retail': '판매', 'stay': '숙박·체험'};
const wantCategoryLabel = {...categoryLabel, 'undecided': '아직 못 정했어요'};
const modeLabel = {'keep': '그대로', 'change': '바꿔서', 'placeOnly': '자리만'};
const modeOptions = [
  ('keep', '그대로 잇기', '파는 것, 이름, 단골까지 그대로 받아요'),
  ('change', '바꿔 잇기', '자리와 단골은 받고, 파는 것은 바꿔요'),
  ('placeOnly', '자리만 잇기', '자리와 설비만 받고 새로 시작해요'),
  ('unsure', '잘 모르겠어요', '가게를 보고 같이 정해요'),
];
const budgetLabel = {'low': '1,000만 원 이하', 'mid': '1,000만~3,000만 원', 'high': '3,000만 원 이상'};
const residenceLabel = {'living': '살고 있어요', 'moving': '이사할 생각이에요', 'commuting': '오가면서 할 생각이에요'};
const statusLabel = {'verified': '확인함', 'stated': '사장님 말씀', 'unknown': '미확인'};
const statusDesc = {'verified': '자료로 확인한 것', 'stated': '사장님이 말한 것, 아직 자료 없음', 'unknown': '아직 모르는 것'};
const handoverLabel = {'now': '바로', '1y': '1년 안', '3y': '3년 안', '5y': '5년 안'};
const landlordLabel = {'agreed': '새 임차인과 계약하기로 했어요', 'talked': '이야기해 봤어요', 'not_yet': '아직 이야기 안 했어요'};
const revenueDocsLabel = {'yes': '보여 줄 수 있어요', 'partial': '일부만', 'hard': '어려워요'};
const listingStatusLabel = {'pending': '검토 중', 'active': '올라가 있음', 'paused': '잠시 내림', 'closed': '거래 끝', 'rejected': '고쳐 주세요'};
const stageLabel = {'inquiry': '문의', 'disclosed': '정보 공개', 'trial': '2주 체험', 'contract': '계약', 'done': '이어받기 성사', 'cancelled': '마무리됨'};
const stageDesc = {
  'inquiry': '서로 인사하고 궁금한 걸 물어봐요.',
  'disclosed': '사장님이 매출과 임대 조건을 보여 줬어요.',
  'trial': '사장님과 2주 동안 같이 일해 봐요.',
  'contract': '임대차 계약은 제휴 공인중개사가 진행해요.',
  'done': '잇-자리가 안착 6개월을 함께해요.',
  'cancelled': '이 대화는 끝났어요.',
};
const roleLabel = {'seeker': '청년', 'owner': '사장님', 'admin': '관리자'};
const adStatusLabel = {'requested': '입금 확인 중', 'active': '노출 중', 'expired': '끝남', 'cancelled': '취소됨'};
const feeStatusLabel = {'pending': '청구 전', 'invoiced': '청구함', 'paid': '입금 확인', 'waived': '면제'};
const payerLabel = {'owner': '사장님', 'seeker': '청년'};

// ── 수익 모델: 중개료 + 상위 노출 광고료 ──

class BrokerageRule {
  final String payer;
  final double ratePercent;
  final int minWon;
  const BrokerageRule(this.payer, this.ratePercent, this.minWon);
}

class AdPlanInfo {
  final String label;
  final int days;
  final int priceWon;
  const AdPlanInfo(this.label, this.days, this.priceWon);
}

const brokerageRules = [
  BrokerageRule('owner', 3, 300000),
  BrokerageRule('seeker', 3, 300000),
];

const adPlans = {
  'week': AdPlanInfo('7일', 7, 30000),
  'month': AdPlanInfo('30일', 30, 90000),
};

class Fee {
  final String payer;
  final double ratePercent;
  final int amountWon;
  const Fee(this.payer, this.ratePercent, this.amountWon);
}

/// 양도대금(만 원) → 쪽마다 낼 중개료(원). 천 원 단위 반올림, 최소 금액 보장.
List<Fee> brokerageFees(int dealPriceManwon) => brokerageRules.map((b) {
      final raw = dealPriceManwon * 10000 * b.ratePercent / 100;
      final rounded = (raw / 1000).round() * 1000;
      return Fee(b.payer, b.ratePercent, rounded < b.minWon ? b.minWon : rounded);
    }).toList();

String _comma(int v) {
  final s = v.abs().toString();
  final b = StringBuffer();
  for (var i = 0; i < s.length; i++) {
    if (i > 0 && (s.length - i) % 3 == 0) b.write(',');
    b.write(s[i]);
  }
  return '${v < 0 ? '-' : ''}$b';
}

/// 30 → "30만 원", 3000 → "3,000만 원", 12400 → "1억 2,400만 원"
String formatManwon(int v) {
  if (v >= 10000) {
    final eok = v ~/ 10000;
    final rest = v % 10000;
    return rest > 0 ? '$eok억 ${_comma(rest)}만 원' : '$eok억 원';
  }
  return '${_comma(v)}만 원';
}

/// 30000 → "3만 원", 125000 → "12만 5,000원", 900 → "900원"
String formatWon(int v) {
  if (v >= 10000) {
    final man = v ~/ 10000;
    final rest = v % 10000;
    return rest > 0 ? '${_comma(man)}만 ${_comma(rest)}원' : '${_comma(man)}만 원';
  }
  return '${_comma(v)}원';
}

String commaNum(int v) => _comma(v);

bool stageAtLeast(String? stage, String min) {
  if (stage == null || stage == 'cancelled') return false;
  return stageFlow.indexOf(stage) >= stageFlow.indexOf(min);
}

bool passwordOk(String p) => p.length >= 8 && RegExp(r'[A-Za-z]').hasMatch(p) && RegExp(r'\d').hasMatch(p);
