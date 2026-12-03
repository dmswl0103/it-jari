// API 클라이언트 — 웹과 같은 JWT 방식.
//   access token 은 Authorization: Bearer 로, 만료되면 refresh token 으로 한 번 갱신 후 다시 보내요.
//   토큰은 기기 보안 저장소(Keychain/Keystore)에 둬요.
import 'dart:async';
import 'dart:convert';
import 'dart:io' show Platform;

import 'package:flutter/foundation.dart' show kReleaseMode;

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;

import 'models.dart';

/// 앱 환경과 API 주소 — 빌드할 때 env 파일로 넣어요 (scripts/run.sh · scripts/build.sh 가 붙여 줘요).
///   flutter run   --dart-define-from-file=env/local.json   → 로컬 도커 백엔드 (:8787)
///   flutter build --dart-define-from-file=env/prod.json    → https://home.goldenmine.kr/it_jari/api
/// env 파일 없이 실행하면 디버그는 local, 릴리스는 prod 로 봐요.
const appEnv = String.fromEnvironment(
  'ENV',
  defaultValue: kReleaseMode ? 'prod' : 'local',
);
const prodApiBase = 'https://home.goldenmine.kr/it_jari/api';
const _apiBase = String.fromEnvironment('API_BASE');
const _apiBaseAndroid = String.fromEnvironment(
  'API_BASE_ANDROID',
); // 안드로이드 에뮬레이터는 10.0.2.2 가 내 컴퓨터

String get defaultApiBase {
  if (Platform.isAndroid && _apiBaseAndroid.isNotEmpty) return _apiBaseAndroid;
  if (_apiBase.isNotEmpty) return _apiBase;
  if (appEnv == 'prod') return prodApiBase;
  return Platform.isAndroid
      ? 'http://10.0.2.2:8787/api'
      : 'http://127.0.0.1:8787/api';
}

class ApiException implements Exception {
  final int status;
  final String code;
  final String message;
  ApiException(this.status, this.code, this.message);
  @override
  String toString() => message;
}

class Tokens {
  final String accessToken;
  final String refreshToken;
  final DateTime expiresAt;
  Tokens(this.accessToken, this.refreshToken, this.expiresAt);

  factory Tokens.fromAuth(Json j) => Tokens(
    j['accessToken'] as String,
    j['refreshToken'] as String,
    DateTime.now().add(Duration(seconds: (j['expiresIn'] as num).toInt())),
  );
  Json toJson() => {
    'a': accessToken,
    'r': refreshToken,
    'e': expiresAt.millisecondsSinceEpoch,
  };
  factory Tokens.fromStore(Json j) => Tokens(
    j['a'] as String,
    j['r'] as String,
    DateTime.fromMillisecondsSinceEpoch(j['e'] as int),
  );
}

abstract class TokenStore {
  Future<Tokens?> read();
  Future<void> write(Tokens t);
  Future<void> clear();
}

class SecureTokenStore implements TokenStore {
  static const _key = 'itjari_auth';
  final _s = const FlutterSecureStorage();
  @override
  Future<Tokens?> read() async {
    final raw = await _s.read(key: _key);
    if (raw == null) return null;
    try {
      return Tokens.fromStore(jsonDecode(raw) as Json);
    } catch (_) {
      return null;
    }
  }

  @override
  Future<void> write(Tokens t) =>
      _s.write(key: _key, value: jsonEncode(t.toJson()));
  @override
  Future<void> clear() => _s.delete(key: _key);
}

/// 테스트·미리보기용
class MemoryTokenStore implements TokenStore {
  Tokens? _t;
  @override
  Future<Tokens?> read() async => _t;
  @override
  Future<void> write(Tokens t) async => _t = t;
  @override
  Future<void> clear() async => _t = null;
}

class Api {
  final String base;
  final http.Client client;
  final TokenStore store;
  Tokens? _tokens;
  Future<bool>? _refreshing;
  bool _loaded = false;

  /// 갱신에 실패해 로그아웃됐을 때
  final _signedOut = StreamController<void>.broadcast();
  Stream<void> get onSignedOut => _signedOut.stream;

  Api({String? base, http.Client? client, TokenStore? store})
    : base = base ?? defaultApiBase,
      client = client ?? http.Client(),
      store = store ?? SecureTokenStore();

  Future<void> _load() async {
    if (_loaded) return;
    _tokens = await store.read();
    _loaded = true;
  }

  Future<bool> get hasTokens async {
    await _load();
    return _tokens != null;
  }

  Future<void> saveTokens(Json authResponse) async {
    _tokens = Tokens.fromAuth(authResponse);
    _loaded = true;
    await store.write(_tokens!);
  }

  Future<void> clearTokens({bool notify = false}) async {
    _tokens = null;
    await store.clear();
    if (notify) _signedOut.add(null);
  }

  String? get refreshToken => _tokens?.refreshToken;

  Future<bool> refresh() {
    return _refreshing ??= () async {
      try {
        final current = _tokens;
        if (current == null) return false;
        final res = await client.post(
          Uri.parse('$base/auth/refresh'),
          headers: {'Content-Type': 'application/json'},
          body: jsonEncode({'refreshToken': current.refreshToken}),
        );
        if (res.statusCode != 200) {
          await clearTokens(notify: true);
          return false;
        }
        await saveTokens(jsonDecode(utf8.decode(res.bodyBytes)) as Json);
        return true;
      } catch (_) {
        return false; // 네트워크 문제 — 토큰은 지우지 않아요
      } finally {
        _refreshing = null;
      }
    }();
  }

  /// 곧 만료될 토큰은 미리 갱신
  Future<String?> freshAccessToken() async {
    await _load();
    final t = _tokens;
    if (t == null) return null;
    if (t.expiresAt.difference(DateTime.now()).inSeconds < 30) await refresh();
    return _tokens?.accessToken;
  }

  Future<Json> request(String method, String path, {Object? body}) async {
    Future<http.Response> send() async {
      final token = await freshAccessToken();
      final req = http.Request(method, Uri.parse('$base$path'));
      if (body != null) {
        req.headers['Content-Type'] = 'application/json';
        req.body = jsonEncode(body);
      }
      if (token != null) req.headers['Authorization'] = 'Bearer $token';
      return http.Response.fromStream(await client.send(req));
    }

    http.Response res;
    try {
      res = await send();
      if (res.statusCode == 401 && _tokens != null) {
        final peek = _decode(res);
        if (peek['error'] == 'token_expired' && await refresh()) {
          res = await send();
        }
      }
    } on ApiException {
      rethrow;
    } catch (_) {
      throw ApiException(0, 'network', '인터넷 연결을 확인해 주세요.');
    }
    final data = _decode(res);
    // 주소가 잘못돼 웹 페이지(HTML) 같은 게 오면 — 화면에서 형 변환 오류가 나지 않게 여기서 멈춰요
    if (res.statusCode < 400 && data.isEmpty) {
      throw ApiException(
        res.statusCode,
        'bad_response',
        '서버 응답을 읽지 못했어요. API 주소($base)를 확인해 주세요.',
      );
    }
    if (res.statusCode >= 400) {
      throw ApiException(
        res.statusCode,
        data['error'] as String? ?? 'error',
        data['message'] as String? ?? '잠시 문제가 생겼어요. 다시 해 주세요.',
      );
    }
    return data;
  }

  Json _decode(http.Response r) {
    try {
      final v = jsonDecode(utf8.decode(r.bodyBytes));
      return v is Json ? v : {'data': v};
    } catch (_) {
      return {};
    }
  }

  Future<Json> get(String path) => request('GET', path);
  Future<Json> post(String path, [Object? body]) =>
      request('POST', path, body: body ?? {});
  Future<Json> put(String path, Object body) =>
      request('PUT', path, body: body);
  Future<Json> patch(String path, Object body) =>
      request('PATCH', path, body: body);
  Future<Json> delete(String path, [Object? body]) =>
      request('DELETE', path, body: body ?? {});

  // 클릭 기록 — 실패해도 무시
  void track(String event, [Json? payload]) {
    request(
      'POST',
      '/track',
      body: {'event': event, 'payload': ?payload},
    ).catchError((_) => <String, dynamic>{});
  }
}
