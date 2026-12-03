// 로컬 도커 백엔드에 실제로 붙는 테스트 — 앱의 Api·Realtime·모델이 서버와 맞는지.
//   (../deploy/scripts/start.sh local && ../deploy/scripts/seed.sh local 뒤)
//   LIVE_API=http://127.0.0.1:8787/api flutter test test/live_api_test.dart
// LIVE_API 가 없으면 건너뛰어요.
import 'dart:async';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:itjari/core/api.dart';
import 'package:itjari/core/models.dart';
import 'package:itjari/core/realtime.dart';

final base = Platform.environment['LIVE_API'];

void main() {
  final skip = base == null ? 'LIVE_API 가 없어서 건너뛰어요' : null;
  final uniq = DateTime.now().millisecondsSinceEpoch.toRadixString(36);

  test('앱 클라이언트로 가입 → 문의 → 실시간 메시지 → 정보 공개 → 매출 열람', () async {
    final seeker = Api(base: base, store: MemoryTokenStore());
    final owner = Api(base: base, store: MemoryTokenStore());

    // 가입(JWT 저장) → 내 정보
    final s = await seeker.post('/auth/signup', {
      'email': 'app-$uniq@itjari.test', 'password': 'pass1234', 'name': '앱청년$uniq', 'role': 'seeker', 'agreeTerms': true, 'agreePrivacy': true,
    });
    await seeker.saveTokens(s);
    expect(User.fromJson((await seeker.get('/me'))['user'] as Json).name, '앱청년$uniq');

    // 목록 → 시드 가게 '강화읍 떡집 A'
    final list = ((await seeker.get('/listings'))['listings'] as List).map((j) => Listing.fromJson(j as Json)).toList();
    final ttok = list.firstWhere((l) => l.alias == '강화읍 떡집 A');
    var detail = Listing.fromJson((await seeker.get('/listings/${ttok.id}'))['listing'] as Json);
    expect(detail.private, isNull);

    // 사장님 로그인 + 실시간 연결
    await owner.saveTokens(await owner.post('/auth/login', {'email': 'owner@itjari.test', 'password': 'itjari1234'}));
    final rt = Realtime(owner);
    final got = Completer<Json>();
    final sub = rt.events.listen((e) {
      if (e['type'] == 'message' && (e['message'] as Json)['body'] == '앱에서 보낸 메시지 $uniq' && !got.isCompleted) got.complete(e);
    });
    rt.start();
    await Future<void>.delayed(const Duration(milliseconds: 500));

    // 문의 → 메시지
    final convId = ((await seeker.post('/listings/${ttok.id}/conversations', {}))['id'] as num).toInt();
    await seeker.post('/conversations/$convId/messages', {'body': '앱에서 보낸 메시지 $uniq'});
    final ev = await got.future.timeout(const Duration(seconds: 5));
    expect(Message.fromJson(ev['message'] as Json).conversationId, convId);
    rt.stop();
    await sub.cancel();

    // 대화 모델
    final conv = Conversation.fromJson((await owner.get('/conversations/$convId'))['conversation'] as Json);
    expect(conv.myRole, 'owner');
    expect(conv.messages.last.body, '앱에서 보낸 메시지 $uniq');
    final seekerView = Conversation.fromJson((await seeker.get('/conversations/$convId'))['conversation'] as Json);
    expect(seekerView.counterpartName, '강화읍 떡집 A 사장님');

    // 정보 공개 → 매출 열람
    await owner.post('/conversations/$convId/actions', {'action': 'disclose'});
    detail = Listing.fromJson((await seeker.get('/listings/${ttok.id}'))['listing'] as Json);
    expect(detail.private, isNotNull);
    expect(detail.private!.revenue.map((r) => r.amount), contains(12400));
    expect(detail.viewerStage, 'disclosed');

    // 정리: 대화 마치기
    await seeker.post('/conversations/$convId/actions', {'action': 'cancel'});
  }, skip: skip, timeout: const Timeout(Duration(seconds: 30)));

  test('JWT 갱신: refresh 로 새 토큰, 예전 refresh 는 거절', () async {
    final api = Api(base: base, store: MemoryTokenStore());
    await api.saveTokens(await api.post('/auth/login', {'email': 'seeker@itjari.test', 'password': 'itjari1234'}));
    final old = api.refreshToken;
    expect(await api.refresh(), isTrue);
    expect(api.refreshToken, isNot(old));
    final again = Api(base: base, store: MemoryTokenStore());
    await expectLater(again.post('/auth/refresh', {'refreshToken': old}), throwsA(isA<ApiException>().having((e) => e.status, 'status', 401)));
  }, skip: skip);
}
