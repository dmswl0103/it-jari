// 가게 리포트 — 단계별 공개. 매출·임대 조건은 서버가 볼 권한이 있을 때만 보내요(private != null).
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/domain.dart';
import '../core/models.dart';
import '../core/session.dart';
import '../ui/theme.dart';
import '../ui/widgets.dart';
import 'auth.dart';
import 'chats.dart';
import 'owner.dart';

class ReportScreen extends StatefulWidget {
  final int id;
  const ReportScreen({super.key, required this.id});
  @override
  State<ReportScreen> createState() => _ReportScreenState();
}

class _ReportScreenState extends State<ReportScreen> {
  Listing? l;
  String? error;
  bool busy = false;

  @override
  void initState() {
    super.initState();
    load();
  }

  Future<void> load() async {
    final api = context.read<Session>().api;
    try {
      final r = await api.get('/listings/${widget.id}');
      final listing = Listing.fromJson(r['listing'] as Json);
      if (l == null) api.track('shop_view', {'listingId': widget.id, 'unlocked': listing.private != null});
      if (mounted) setState(() => l = listing);
    } catch (e) {
      if (mounted) setState(() => error = '$e');
    }
  }

  Future<void> inquire() async {
    final s = context.read<Session>();
    s.api.track('inquiry_click', {'listingId': widget.id});
    if (!await ensureLoggedIn(context)) return;
    if (!mounted) return;
    if (!s.isSeeker) {
      snack(context, '청년 계정으로만 문의할 수 있어요.');
      return;
    }
    setState(() => busy = true);
    try {
      final r = await s.api.post('/listings/${widget.id}/conversations', {});
      if (!mounted) return;
      await push(context, ChatRoomScreen(id: (r['id'] as num).toInt()));
      await load();
    } catch (e) {
      if (mounted) snack(context, '$e');
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = context.watch<Session>();
    final x = l;
    if (x == null) {
      return Scaffold(appBar: AppBar(title: const Text('가게 리포트')), body: error != null ? Padding(padding: const EdgeInsets.all(20), child: ErrorBox(error!, onRetry: load)) : const Loading());
    }

    Widget? bottom;
    if (x.viewerIsOwner) {
      bottom = Btn('내 가게 고치기', kind: BtnKind.dark, onPressed: () async {
        await push(context, ListingFormScreen(id: x.id));
        load();
      });
    } else if (x.viewerConversationId != null && x.viewerStage != 'cancelled') {
      bottom = Btn('대화 이어가기 · ${stageLabel[x.viewerStage]}', kind: BtnKind.dark, onPressed: () async {
        await push(context, ChatRoomScreen(id: x.viewerConversationId!));
        load();
      });
    } else if ((s.user == null || s.isSeeker) && x.status == 'active') {
      bottom = Btn(s.user == null ? '로그인하고 문의하기' : '사장님께 문의하기', loading: busy, onPressed: inquire);
    }

    return Scaffold(
      backgroundColor: C.mist,
      appBar: AppBar(title: Text(x.alias)),
      body: RefreshIndicator(
        onRefresh: load,
        child: ListView(padding: EdgeInsets.zero, children: [
          _Summary(x),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
            child: Column(children: [_Place(x), _Assets(x), _Money(x, onInquire: inquire), const _Legend()]),
          ),
        ]),
      ),
      bottomNavigationBar: bottom == null ? null : BottomBar(children: [bottom]),
    );
  }
}

class _Summary extends StatelessWidget {
  final Listing l;
  const _Summary(this.l);
  @override
  Widget build(BuildContext context) => Container(
        color: C.brand,
        padding: const EdgeInsets.fromLTRB(20, 16, 20, 24),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          if (l.viewerIsOwner)
            Padding(padding: const EdgeInsets.only(bottom: 10), child: Pill('내 가게 · ${listingStatusLabel[l.status]}', bg: C.accentSoft, fg: C.accent)),
          const Text('가게 리포트', style: TextStyle(color: Colors.white60, fontSize: 13, fontWeight: FontWeight.w600)),
          Text(l.alias, style: const TextStyle(color: Colors.white, fontSize: 26, fontWeight: FontWeight.w800)),
          const SizedBox(height: 6),
          Text('${categoryLabel[l.category]} · ${l.years}년째 · 연 매출 ${l.revenueBand}', style: const TextStyle(color: Colors.white70, fontSize: 15)),
          Text('📍 ${l.area} ${l.areaDetail}', style: const TextStyle(color: Colors.white60, fontSize: 13)),
          Text('예상 양도대금 ${formatManwon(l.transferMin)}~${formatManwon(l.transferMax)} · ${handoverLabel[l.handoverWhen]}',
              style: const TextStyle(color: Colors.white60, fontSize: 13)),
          const SizedBox(height: 12),
          ModeBadges(l.modes, onDark: true),
          if (l.reason.isNotEmpty)
            Container(
              width: double.infinity,
              margin: const EdgeInsets.only(top: 18),
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(16)),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Row(children: [
                  const Expanded(child: Text('가게를 넘기려는 이유', style: TextStyle(color: C.sub, fontSize: 13, fontWeight: FontWeight.w600))),
                  StatusMark(l.ver('reason')),
                ]),
                const SizedBox(height: 6),
                Text(l.reason, style: const TextStyle(fontSize: 15, height: 1.5)),
              ]),
            ),
        ]),
      );
}

class _Row extends StatelessWidget {
  final String label;
  final String? status;
  final Widget child;
  const _Row(this.label, {this.status, required this.child});
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 14),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Expanded(child: Text(label, style: const TextStyle(color: C.sub, fontSize: 13, fontWeight: FontWeight.w600))),
            if (status != null) StatusMark(status!),
          ]),
          const SizedBox(height: 6),
          child,
        ]),
      );
}

Widget _stat(String label, String value) => Expanded(
      child: Container(
        margin: const EdgeInsets.only(right: 6),
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
        decoration: BoxDecoration(color: C.mist, borderRadius: BorderRadius.circular(12)),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(label, style: const TextStyle(fontSize: 11, color: C.sub)),
          Text(value, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: C.brand)),
        ]),
      ),
    );

class _Place extends StatelessWidget {
  final Listing l;
  const _Place(this.l);
  @override
  Widget build(BuildContext context) {
    const badge = Pill('✦ 공공 데이터와 지도 리뷰로 작성', fg: C.brand, outline: true);
    final p = l.place;
    if (p == null) {
      return const SectionCard(title: '자리와 평판', extra: badge, children: [
        Text('코디네이터가 유동 인구·주변 가게·손님 평을 확인하고 있어요. 확인이 끝나면 여기에 채워져요.', style: TextStyle(color: C.sub, height: 1.5)),
      ]);
    }
    String m(num v) => v == 0 ? '시장 안' : '${commaNum(v.toInt())}m';
    return SectionCard(title: '자리와 평판', extra: badge, children: [
      if (p.summary.isNotEmpty)
        Container(
          width: double.infinity,
          margin: const EdgeInsets.only(bottom: 14),
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(color: C.mist, borderRadius: BorderRadius.circular(16)),
          child: Text(p.summary, style: const TextStyle(height: 1.5)),
        ),
      _Row('지나다니는 사람 (하루 평균)', status: '${p.footTraffic['status']}', child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [_stat('평일', '${commaNum((p.footTraffic['weekday'] as num).toInt())}명'), _stat('주말', '${commaNum((p.footTraffic['weekend'] as num).toInt())}명')]),
        if ('${p.footTraffic['peak']}'.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 6), child: Text('많은 시간대 · ${p.footTraffic['peak']}', style: const TextStyle(color: C.sub, fontSize: 13))),
      ])),
      _Row('주변 (반경 300m)', status: '${p.nearby['status']}', child: Row(children: [
        _stat('같은 업종', '${p.nearby['sameCategory']}곳'),
        _stat('시장까지', m(p.nearby['marketDistanceM'] as num)),
        _stat('버스 정류장', m(p.nearby['busStopDistanceM'] as num)),
      ])),
      _Row('손님 평', status: '${p.reviews['status']}', child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text('★ ${(p.reviews['rating'] as num).toStringAsFixed(1)}  리뷰 ${commaNum((p.reviews['count'] as num).toInt())}개',
            style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700, color: C.brand)),
        const SizedBox(height: 6),
        Wrap(spacing: 6, runSpacing: 6, children: [for (final t in (p.reviews['tags'] as List)) Pill('#$t', fg: C.ink)]),
      ])),
    ]);
  }
}

class _Assets extends StatelessWidget {
  final Listing l;
  const _Assets(this.l);
  @override
  Widget build(BuildContext context) {
    final cells = [('자리', l.assets.place), ('단골', l.assets.regulars), ('설비', l.assets.equipment), ('방식', l.assets.knowhow)].where((c) => c.$2.isNotEmpty);
    return SectionCard(title: '넘겨받을 수 있는 것', extra: StatusMark(l.ver('assets')), children: [
      Wrap(spacing: 8, runSpacing: 8, children: [
        for (final (k, v) in cells)
          LayoutBuilder(builder: (context, c) => Container(
                width: (MediaQuery.of(context).size.width - 32 - 40 - 8) / 2,
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(color: C.mist, borderRadius: BorderRadius.circular(16)),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(k, style: const TextStyle(fontWeight: FontWeight.w700, color: C.brand)),
                  const SizedBox(height: 4),
                  Text(v, style: const TextStyle(fontSize: 13)),
                ]),
              )),
      ]),
      const SizedBox(height: 12),
      Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(border: Border.all(color: C.line), borderRadius: BorderRadius.circular(16)),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Expanded(
            child: Text.rich(TextSpan(children: [
              const TextSpan(text: '가능한 업종 ', style: TextStyle(fontWeight: FontWeight.w600, color: C.brand)),
              TextSpan(text: l.convertibleTo.map((c) => categoryLabel[c]).join('·')),
              if (l.allowedUse.isNotEmpty) TextSpan(text: '\n${l.allowedUse}', style: const TextStyle(color: C.sub, fontSize: 13)),
            ])),
          ),
          StatusMark(l.ver('allowedUse')),
        ]),
      ),
    ]);
  }
}

class _Money extends StatelessWidget {
  final Listing l;
  final VoidCallback onInquire;
  const _Money(this.l, {required this.onInquire});

  @override
  Widget build(BuildContext context) {
    final p = l.private;
    if (p == null) {
      final waiting = l.viewerConversationId != null && l.viewerStage == 'inquiry';
      return SectionCard(title: '매출과 임대 조건', extra: const Pill('🔒 잠김', bg: C.brand, fg: Colors.white), children: [
        Container(
          height: 120,
          decoration: BoxDecoration(color: C.mist, borderRadius: BorderRadius.circular(16)),
          child: const Center(child: Icon(Icons.lock_outline, size: 36, color: C.brand)),
        ),
        const SizedBox(height: 14),
        const Text("최근 3년 매출, 월세와 보증금, 건물주 확인 내용은 사장님과 대화를 시작하고, 사장님이 '정보 공개'를 누르면 볼 수 있어요.",
            style: TextStyle(height: 1.5, fontSize: 15)),
        const SizedBox(height: 12),
        if (waiting)
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(color: C.accentSoft, borderRadius: BorderRadius.circular(16)),
            child: const Text('문의를 보냈어요. 사장님이 정보를 공개하면 여기가 풀려요.', style: TextStyle(color: C.accent, fontWeight: FontWeight.w600)),
          )
        else if (!l.viewerIsOwner && !l.viewerIsAdmin)
          Btn('사장님께 문의하고 정보 받기', kind: BtnKind.outline, onPressed: onInquire),
      ]);
    }

    final rev = [...p.revenue]..sort((a, b) => a.year.compareTo(b.year));
    final maxAmt = rev.isEmpty ? 1 : rev.map((r) => r.amount).reduce((a, b) => a > b ? a : b);
    int? trend;
    if (rev.length >= 2 && rev[rev.length - 2].amount > 0) {
      trend = ((rev.last.amount - rev[rev.length - 2].amount) / rev[rev.length - 2].amount * 100).round();
    }
    return SectionCard(title: '매출과 임대 조건', children: [
      _Row('최근 매출', status: l.ver('revenue'), child: rev.isEmpty
          ? Text('아직 적지 않았어요 (자료: ${revenueDocsLabel[p.revenueDocs]})', style: const TextStyle(color: C.sub))
          : Column(children: [
              SizedBox(
                height: 170,
                child: Row(crossAxisAlignment: CrossAxisAlignment.end, mainAxisAlignment: MainAxisAlignment.spaceEvenly, children: [
                  for (var i = 0; i < rev.length; i++)
                    Column(mainAxisAlignment: MainAxisAlignment.end, children: [
                      Text(formatManwon(rev[i].amount).replaceAll(' 원', ''), style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
                      const SizedBox(height: 4),
                      Container(
                        width: 48,
                        height: 110 * rev[i].amount / maxAmt,
                        decoration: BoxDecoration(color: i == rev.length - 1 ? C.brand : const Color(0xFFA9BDB2), borderRadius: const BorderRadius.vertical(top: Radius.circular(8))),
                      ),
                      const SizedBox(height: 4),
                      Text('${rev[i].year}년', style: const TextStyle(fontSize: 13, color: C.sub)),
                    ]),
                ]),
              ),
              if (trend != null)
                Container(
                  width: double.infinity,
                  margin: const EdgeInsets.only(top: 10),
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(color: C.mist, borderRadius: BorderRadius.circular(16)),
                  child: Text('지난해보다 ${trend > 0 ? '+$trend' : '$trend'}% ${trend < 0 ? '줄었어요' : trend > 0 ? '늘었어요' : '같아요'}',
                      style: const TextStyle(fontWeight: FontWeight.w600, color: C.brand)),
                ),
            ])),
      _Row('월세와 보증금', status: l.ver('rent'), child: Text(
        p.deposit == null || p.monthlyRent == null ? '아직 확인하지 못했어요' : '보증금 ${formatManwon(p.deposit!)} · 월세 ${formatManwon(p.monthlyRent!)}',
        style: const TextStyle(fontSize: 15),
      )),
      _Row('건물주 확인', status: l.ver('landlord'), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(landlordLabel[p.landlordState] ?? '', style: const TextStyle(fontWeight: FontWeight.w600)),
        if (p.landlordNote.isNotEmpty) Text(p.landlordNote, style: const TextStyle(color: C.sub, fontSize: 14)),
      ])),
    ]);
  }
}

class _Legend extends StatelessWidget {
  const _Legend();
  @override
  Widget build(BuildContext context) => SectionCard(title: '확인 표시 보는 법', children: [
        for (final s in ['verified', 'stated', 'unknown'])
          Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: Row(children: [SizedBox(width: 96, child: Align(alignment: Alignment.centerLeft, child: StatusMark(s))), Expanded(child: Text(statusDesc[s]!))]),
          ),
      ]);
}
