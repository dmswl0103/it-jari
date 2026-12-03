// JWT 처리 — access 만료 → refresh 로 한 번 갱신 후 다시 보내기, 갱신 실패 → 로그아웃 알림
import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:itjari/core/api.dart';

http.Response json(int status, Object body) =>
    http.Response.bytes(utf8.encode(jsonEncode(body)), status, headers: {'content-type': 'application/json; charset=utf-8'});

Map<String, dynamic> auth(String a, String r) => {'accessToken': a, 'refreshToken': r, 'expiresIn': 3600, 'user': {'id': 1, 'email': 'a@b.c', 'name': '가', 'role': 'seeker'}};

void main() {
  test('만료된 access token 이면 refresh 후 다시 보내요', () async {
    final seen = <String>[];
    final client = MockClient((req) async {
      seen.add('${req.method} ${req.url.path} ${req.headers['Authorization'] ?? ''}');
      if (req.url.path.endsWith('/auth/refresh')) {
        expect(jsonDecode(req.body)['refreshToken'], 'r1');
        return json(200, auth('a2', 'r2'));
      }
      if (req.headers['Authorization'] == 'Bearer a1') return json(401, {'error': 'token_expired', 'message': '만료'});
      return json(200, {'ok': true, 'name': '한글'});
    });
    final api = Api(base: 'http://x/api', client: client, store: MemoryTokenStore());
    await api.saveTokens(auth('a1', 'r1'));

    final r = await api.get('/me');
    expect(r['name'], '한글');
    expect(seen, ['GET /api/me Bearer a1', 'POST /api/auth/refresh ', 'GET /api/me Bearer a2']);
    expect(api.refreshToken, 'r2');
  });

  test('refresh 도 거절되면 토큰을 지우고 로그아웃을 알려요', () async {
    final client = MockClient((req) async {
      if (req.url.path.endsWith('/auth/refresh')) return json(401, {'error': 'refresh_invalid', 'message': '다시 로그인'});
      return json(401, {'error': 'token_expired', 'message': '만료'});
    });
    final api = Api(base: 'http://x/api', client: client, store: MemoryTokenStore());
    await api.saveTokens(auth('a1', 'r1'));
    var signedOut = false;
    api.onSignedOut.listen((_) => signedOut = true);

    await expectLater(api.get('/conversations'), throwsA(isA<ApiException>().having((e) => e.status, 'status', 401)));
    await Future<void>.delayed(Duration.zero);
    expect(signedOut, isTrue);
    expect(await api.hasTokens, isFalse);
  });

  test('서버 오류 메시지를 그대로 보여 줘요', () async {
    final api = Api(base: 'http://x/api', client: MockClient((_) async => json(409, {'error': 'email_taken', 'message': '이미 가입한 이메일이에요.'})), store: MemoryTokenStore());
    await expectLater(api.post('/auth/signup', {}), throwsA(isA<ApiException>().having((e) => e.message, 'message', '이미 가입한 이메일이에요.')));
  });

  test('JSON 이 아닌 응답(엉뚱한 주소의 HTML)이면 형 변환 오류 대신 안내 문구', () async {
    final api = Api(base: 'http://x/api', client: MockClient((_) async => http.Response('<!doctype html><html></html>', 200, headers: {'content-type': 'text/html'})), store: MemoryTokenStore());
    await expectLater(api.get('/listings'), throwsA(isA<ApiException>().having((e) => e.code, 'code', 'bad_response')));
  });

  test('네트워크가 끊기면 안내 문구', () async {
    final api = Api(base: 'http://x/api', client: MockClient((_) async => throw Exception('down')), store: MemoryTokenStore());
    await expectLater(api.get('/listings'), throwsA(isA<ApiException>().having((e) => e.code, 'code', 'network')));
  });
}
