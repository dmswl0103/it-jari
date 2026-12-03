// app/lib/core/domain.dart 가 shared/domain.ts 와 같은 값을 쓰는지 (지역·매출 구간·요금)
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:itjari/core/domain.dart';

void main() {
  final ts = File('../shared/domain.ts').readAsStringSync();

  List<String> tsStringArray(String name) {
    final m = RegExp('export const $name = \\[([\\s\\S]*?)\\];').firstMatch(ts)!;
    return RegExp(r"'([^']+)'").allMatches(m.group(1)!).map((x) => x.group(1)!).toList();
  }

  test('지역 목록이 같아요', () => expect(areas, tsStringArray('AREAS')));
  test('매출 구간이 같아요', () => expect(revenueBands, tsStringArray('REVENUE_BANDS')));

  test('중개료 규칙이 같아요', () {
    final rules = RegExp(r"\{ payer: '(\w+)', ratePercent: ([\d.]+), minWon: ([\d_]+) \}").allMatches(ts).toList();
    expect(rules.length, brokerageRules.length);
    for (var i = 0; i < rules.length; i++) {
      expect(brokerageRules[i].payer, rules[i].group(1));
      expect(brokerageRules[i].ratePercent, double.parse(rules[i].group(2)!));
      expect(brokerageRules[i].minWon, int.parse(rules[i].group(3)!.replaceAll('_', '')));
    }
  });

  test('광고 요금이 같아요', () {
    final plans = RegExp(r"(\w+): \{ label: '([^']+)', days: (\d+), priceWon: ([\d_]+) \}").allMatches(ts).toList();
    expect(plans.length, adPlans.length);
    for (final m in plans) {
      final p = adPlans[m.group(1)]!;
      expect(p.label, m.group(2));
      expect(p.days, int.parse(m.group(3)!));
      expect(p.priceWon, int.parse(m.group(4)!.replaceAll('_', '')));
    }
  });
}
