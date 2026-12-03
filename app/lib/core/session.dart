// 로그인 상태 — 회원, 안 읽은 메시지 수, 실시간 연결, 고른 조건
import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'api.dart';
import 'models.dart';
import 'realtime.dart';

class Session extends ChangeNotifier {
  final Api api;
  late final Realtime realtime;
  User? user;
  int unread = 0;
  bool ready = false;
  StreamSubscription<Json>? _sub;
  StreamSubscription<void>? _out;
  Timer? _debounce;

  /// 테스트에서는 실시간 연결을 끌 수 있어요.
  final bool realtimeEnabled;

  Session(this.api, {this.realtimeEnabled = true}) {
    realtime = Realtime(api);
    _out = api.onSignedOut.listen((_) => _setUser(null));
  }

  bool get isSeeker => user?.role == 'seeker';
  bool get isOwner => user?.role == 'owner';
  bool get isAdmin => user?.role == 'admin';

  Future<void> init() async {
    await refreshMe();
    ready = true;
    notifyListeners();
  }

  void _setUser(User? u) {
    final changed = u?.id != user?.id;
    user = u;
    if (u == null) unread = 0;
    if (changed) {
      if (u != null && realtimeEnabled) {
        realtime.start();
        _sub ??= realtime.events.listen(_onEvent);
      } else {
        realtime.stop();
      }
    }
    notifyListeners();
  }

  void _onEvent(Json e) {
    final mine = e['type'] == 'message' && (e['message'] as Json?)?['senderId'] == user?.id;
    if (!mine) {
      _debounce?.cancel();
      _debounce = Timer(const Duration(milliseconds: 300), refreshMe);
    }
  }

  Future<void> refreshMe() async {
    if (!await api.hasTokens) {
      _setUser(null);
      return;
    }
    try {
      final me = await api.get('/me');
      unread = (me['unread'] as num?)?.toInt() ?? 0;
      _setUser(me['user'] == null ? null : User.fromJson(me['user'] as Json));
    } catch (_) {/* 네트워크 문제면 그대로 */}
  }

  Future<User> login(String email, String password) async {
    final r = await api.post('/auth/login', {'email': email, 'password': password});
    await api.saveTokens(r);
    _setUser(User.fromJson(r['user'] as Json));
    unawaited(refreshMe());
    return user!;
  }

  Future<User> signup(Json input) async {
    final r = await api.post('/auth/signup', input);
    await api.saveTokens(r);
    _setUser(User.fromJson(r['user'] as Json));
    return user!;
  }

  Future<void> logout() async {
    final rt = api.refreshToken;
    if (rt != null) {
      try {
        await api.post('/auth/logout', {'refreshToken': rt});
      } catch (_) {}
    }
    await api.clearTokens();
    _setUser(null);
  }

  void setUser(User u) => _setUser(u);

  // ── 고른 조건: 기기에 두고, 청년으로 로그인했으면 서버에도 ──
  static const _prefsKey = 'itjari_prefs';

  Future<Preferences?> loadPreferences() async {
    if (isSeeker) {
      try {
        final r = await api.get('/me/preferences');
        if (r['preferences'] != null) {
          final p = Preferences.fromJson(r['preferences'] as Json);
          await _saveLocal(p);
          return p;
        }
      } catch (_) {}
    }
    final sp = await SharedPreferences.getInstance();
    final raw = sp.getString(_prefsKey);
    if (raw == null) return null;
    try {
      return Preferences.fromJson(jsonDecode(raw) as Json);
    } catch (_) {
      return null;
    }
  }

  Future<void> _saveLocal(Preferences p) async {
    final sp = await SharedPreferences.getInstance();
    await sp.setString(_prefsKey, jsonEncode(p.toJson()));
  }

  Future<void> savePreferences(Preferences p) async {
    await _saveLocal(p);
    if (isSeeker) await api.put('/me/preferences', p.toJson());
  }

  @override
  void dispose() {
    _sub?.cancel();
    _out?.cancel();
    _debounce?.cancel();
    realtime.stop();
    super.dispose();
  }
}
