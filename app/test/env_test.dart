// env 파일이 API 주소로 이어지는지 — scripts 와 같은 방식으로 돌려요
//   flutter test --dart-define-from-file=env/local.json test/env_test.dart
//   flutter test --dart-define-from-file=env/prod.json  test/env_test.dart
import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:itjari/core/api.dart';

void main() {
  test('env 파일의 API_BASE 를 써요', () {
    final file = File('env/$appEnv.json');
    expect(file.existsSync(), isTrue, reason: 'env/$appEnv.json');
    final env = jsonDecode(file.readAsStringSync()) as Map<String, dynamic>;
    expect(appEnv, env['ENV']);
    expect(defaultApiBase, env['API_BASE']); // 테스트는 안드로이드가 아니라 API_BASE
    if (appEnv == 'prod') expect(defaultApiBase, startsWith('https://'));
  });
}
