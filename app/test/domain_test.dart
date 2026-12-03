// 요금·표시·매칭 규칙 — 웹(shared/domain.ts, web/src/lib/match.ts)과 같은 결과인지
import 'package:flutter_test/flutter_test.dart';
import 'package:itjari/core/domain.dart';
import 'package:itjari/core/match.dart';
import 'package:itjari/core/models.dart';

Listing listing(Map<String, dynamic> over) => Listing.fromJson({
      'id': 1,
      'alias': '가게',
      'category': 'food',
      'convertibleTo': ['food'],
      'years': 10,
      'area': '강화읍',
      'areaDetail': '',
      'revenueBand': '1억~1억 5천만 원',
      'modes': ['keep'],
      'transferMin': 1500,
      'transferMax': 2500,
      'handoverWhen': '1y',
      'ownerNote': '',
      'reason': '',
      'assets': {},
      'allowedUse': '',
      'place': null,
      'verification': {},
      'status': 'active',
      'featured': false,
      ...over,
    });

void main() {
  test('중개료: 양도대금 × 3%, 쪽마다, 최소 30만 원, 천 원 반올림', () {
    final fees = brokerageFees(2000);
    expect(fees.map((f) => f.payer).toSet(), {'owner', 'seeker'});
    expect(fees.every((f) => f.amountWon == 600000), isTrue);
    expect(brokerageFees(100).first.amountWon, 300000);
    expect(brokerageFees(3333).first.amountWon, 1000000);
  });

  test('금액 표시', () {
    expect(formatManwon(30), '30만 원');
    expect(formatManwon(3000), '3,000만 원');
    expect(formatManwon(12400), '1억 2,400만 원');
    expect(formatManwon(20000), '2억 원');
    expect(formatWon(30000), '3만 원');
    expect(formatWon(125000), '12만 5,000원');
    expect(formatWon(900), '900원');
  });

  test('정보 공개 이후 단계만', () {
    expect(stageAtLeast('inquiry', 'disclosed'), isFalse);
    expect(stageAtLeast('trial', 'disclosed'), isTrue);
    expect(stageAtLeast('cancelled', 'disclosed'), isFalse);
    expect(stageAtLeast(null, 'disclosed'), isFalse);
  });

  test('비밀번호 규칙', () {
    expect(passwordOk('pass1234'), isTrue);
    expect(passwordOk('password'), isFalse);
    expect(passwordOk('12345678'), isFalse);
    expect(passwordOk('a1'), isFalse);
  });

  test('매칭: 시연 조건(카페·바꿔 잇기·1~3천·이사)에서 떡집 A 가 맨 위', () {
    const p = Preferences(category: 'cafe', mode: 'change', budget: 'mid', residence: 'moving');
    final ttok = listing({'id': 1, 'alias': '떡집 A', 'years': 32, 'modes': ['keep', 'change'], 'convertibleTo': ['cafe', 'food'], 'transferMin': 1500, 'transferMax': 2500});
    final gukbap = listing({'id': 2, 'alias': '국밥집 B', 'years': 24, 'modes': ['keep'], 'transferMin': 2000, 'transferMax': 3500});
    final hardware = listing({'id': 3, 'alias': '철물점 C', 'category': 'retail', 'years': 41, 'modes': ['placeOnly', 'change'], 'convertibleTo': ['cafe', 'retail', 'stay'], 'transferMin': 3200, 'transferMax': 4800});
    final ranked = rankListings([gukbap, hardware, ttok], p);
    expect(ranked.first.listing.alias, '떡집 A');
    expect(ranked.first.score, 90); // 10 + 30 + 30 + 20
    expect(ranked.first.reason, '카페·디저트로 바꿔 잇기가 가능한 자리예요');
  });

  test('매칭: 광고 가게는 점수와 상관없이 맨 위', () {
    const p = Preferences(category: 'cafe', mode: 'change', budget: 'mid', residence: 'moving');
    final good = listing({'id': 1, 'modes': ['change'], 'convertibleTo': ['cafe']});
    final ad = listing({'id': 2, 'category': 'stay', 'featured': true, 'transferMin': 9000, 'transferMax': 9999});
    expect(rankListings([good, ad], p).first.listing.id, 2);
  });

  test('조건이 없으면 점수 없이 목록만', () {
    final r = rankListings([listing({})], null);
    expect(r.single.score, isNull);
  });
}
