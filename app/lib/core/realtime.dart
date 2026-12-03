// 실시간 알림(SSE) — /api/events 를 Authorization 머리글을 붙여 스트림으로 읽어요.
// 끊기면 1초 → 최대 30초 간격으로 다시 붙고, 다시 붙을 때마다 {type: hello} 를 흘려 화면이 새로 불러오게 해요.
import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

import 'api.dart';
import 'models.dart';

class Realtime {
  final Api api;
  final _events = StreamController<Json>.broadcast();
  bool _stopped = true;
  http.Client? _client;

  Realtime(this.api);

  Stream<Json> get events => _events.stream;

  void start() {
    if (!_stopped) return;
    _stopped = false;
    _loop();
  }

  void stop() {
    _stopped = true;
    _client?.close();
    _client = null;
  }

  Future<void> _loop() async {
    var delay = const Duration(seconds: 1);
    while (!_stopped) {
      try {
        final token = await api.freshAccessToken();
        if (token == null) return;
        _client = http.Client();
        final req = http.Request('GET', Uri.parse('${api.base}/events'))
          ..headers['Authorization'] = 'Bearer $token'
          ..headers['Accept'] = 'text/event-stream';
        final res = await _client!.send(req);
        if (res.statusCode == 401) {
          if (!await api.refresh()) return;
          continue;
        }
        if (res.statusCode != 200) throw Exception('events ${res.statusCode}');
        delay = const Duration(seconds: 1);

        var buf = '';
        await for (final chunk in res.stream.transform(utf8.decoder)) {
          buf += chunk;
          int i;
          while ((i = buf.indexOf('\n\n')) >= 0) {
            final block = buf.substring(0, i);
            buf = buf.substring(i + 2);
            final data = block.split('\n').where((l) => l.startsWith('data:')).map((l) => l.substring(5).trim()).join('\n');
            if (data.isEmpty) continue;
            try {
              _events.add(jsonDecode(data) as Json);
            } catch (_) {/* 모르는 형식 */}
          }
        }
      } catch (_) {
        // 끊김 — 아래에서 다시
      } finally {
        _client?.close();
        _client = null;
      }
      if (_stopped) break;
      await Future<void>.delayed(delay);
      delay = Duration(seconds: (delay.inSeconds * 2).clamp(1, 30));
    }
  }
}
