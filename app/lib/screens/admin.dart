// 관리자(코디네이터) — 요약 / 매물 심사 / 광고 입금 확인 / 중개료 정산 / 회원
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/domain.dart';
import '../core/models.dart';
import '../core/session.dart';
import '../ui/theme.dart';
import '../ui/widgets.dart';
import 'report.dart';

class AdminScreen extends StatelessWidget {
  const AdminScreen({super.key});
  @override
  Widget build(BuildContext context) => DefaultTabController(
        length: 5,
        child: Scaffold(
          backgroundColor: C.mist,
          appBar: AppBar(
            title: const Text('관리자'),
            bottom: const TabBar(
              isScrollable: true,
              labelColor: C.brand,
              indicatorColor: C.brand,
              tabs: [Tab(text: '요약'), Tab(text: '매물'), Tab(text: '광고'), Tab(text: '중개료'), Tab(text: '회원')],
            ),
          ),
          body: const TabBarView(children: [_Summary(), _Listings(), _Ads(), _Fees(), _Users()]),
        ),
      );
}

/// GET 한 번 불러와서 그리는 작은 도우미
class _Load extends StatefulWidget {
  final String path;
  final Widget Function(BuildContext, Json, VoidCallback reload) builder;
  const _Load(this.path, this.builder, {super.key});
  @override
  State<_Load> createState() => _LoadState();
}

class _LoadState extends State<_Load> with AutomaticKeepAliveClientMixin {
  Json? data;
  String? error;
  @override
  bool get wantKeepAlive => true;
  @override
  void initState() {
    super.initState();
    load();
  }

  @override
  void didUpdateWidget(_Load old) {
    super.didUpdateWidget(old);
    if (old.path != widget.path) load();
  }

  Future<void> load() async {
    try {
      final r = await context.read<Session>().api.get(widget.path);
      if (mounted) {
        setState(() {
          data = r;
          error = null;
        });
      }
    } catch (e) {
      if (mounted) setState(() => error = '$e');
    }
  }

  @override
  Widget build(BuildContext context) {
    super.build(context);
    if (error != null) return Padding(padding: const EdgeInsets.all(16), child: ErrorBox(error!, onRetry: load));
    if (data == null) return const Loading();
    return RefreshIndicator(onRefresh: load, child: widget.builder(context, data!, load));
  }
}

Widget _card(List<Widget> children) => Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(16)),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: children),
    );

Widget _line(String k, String v) => Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(children: [Expanded(child: Text(k)), Text(v, style: const TextStyle(fontWeight: FontWeight.w700, color: C.brand))]),
    );

class _Summary extends StatelessWidget {
  const _Summary();
  @override
  Widget build(BuildContext context) => _Load('/admin/summary', (context, s, _) {
        final pending = s['pending'] as Json;
        final revenue = s['revenue'] as Json;
        Widget kpi(String label, num v) => Expanded(
              child: Container(
                margin: const EdgeInsets.symmetric(horizontal: 4),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(color: v > 0 ? C.accent : Colors.white, borderRadius: BorderRadius.circular(16)),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('$v', style: TextStyle(fontSize: 24, fontWeight: FontWeight.w800, color: v > 0 ? Colors.white : C.brand)),
                  Text(label, style: TextStyle(fontSize: 12, color: v > 0 ? Colors.white : C.sub)),
                ]),
              ),
            );
        return ListView(padding: const EdgeInsets.all(16), children: [
          Row(children: [kpi('검토 대기 매물', pending['listings']), kpi('입금 확인할 광고', pending['ads']), kpi('정산 전 중개료', pending['fees'])]),
          const SizedBox(height: 12),
          _card([
            const Text('매출 (입금 확인 기준)', style: TextStyle(fontWeight: FontWeight.w700, color: C.brand)),
            _line('광고료', formatWon((revenue['adsPaidWon'] as num).toInt())),
            _line('중개료', formatWon((revenue['feesPaidWon'] as num).toInt())),
            _line('받을 중개료', formatWon((revenue['feesOpenWon'] as num).toInt())),
          ]),
          _card([
            const Text('회원', style: TextStyle(fontWeight: FontWeight.w700, color: C.brand)),
            for (final e in (s['users'] as Json).entries) _line(roleLabel[e.key] ?? e.key, '${e.value}명'),
          ]),
          _card([
            const Text('매물', style: TextStyle(fontWeight: FontWeight.w700, color: C.brand)),
            for (final e in (s['listings'] as Json).entries) _line(listingStatusLabel[e.key] ?? e.key, '${e.value}곳'),
          ]),
          _card([
            const Text('매칭 단계', style: TextStyle(fontWeight: FontWeight.w700, color: C.brand)),
            for (final e in (s['conversations'] as Json).entries) _line(stageLabel[e.key] ?? e.key, '${e.value}건'),
          ]),
          _card([
            const Text('화면 기록', style: TextStyle(fontWeight: FontWeight.w700, color: C.brand)),
            for (final e in (s['events'] as List).cast<Json>()) _line('${e['event']}', '${e['count']}'),
          ]),
        ]);
      });
}

class _Listings extends StatefulWidget {
  const _Listings();
  @override
  State<_Listings> createState() => _ListingsState();
}

class _ListingsState extends State<_Listings> {
  String status = 'pending';
  @override
  Widget build(BuildContext context) => Column(children: [
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
          child: Row(children: [
            for (final s in ['pending', 'active', 'paused', 'rejected', 'closed', 'all'])
              Padding(
                padding: const EdgeInsets.only(right: 6),
                child: ChoiceChip(
                  label: Text(s == 'all' ? '전체' : listingStatusLabel[s]!),
                  selected: status == s,
                  onSelected: (_) => setState(() => status = s),
                ),
              ),
          ]),
        ),
        Expanded(
          child: _Load('/admin/listings?status=$status', key: ValueKey(status), (context, d, reload) {
            final list = (d['listings'] as List).map((j) => Listing.fromJson(j as Json)).toList();
            if (list.isEmpty) return ListView(children: const [EmptyView('해당하는 매물이 없어요')]);
            return ListView(padding: const EdgeInsets.all(16), children: [
              for (final l in list)
                InkWell(
                  onTap: () async {
                    await push(context, AdminListingScreen(id: l.id));
                    reload();
                  },
                  child: _card([
                    Row(children: [
                      Expanded(child: Text('#${l.id} ${l.alias}', style: const TextStyle(fontWeight: FontWeight.w700, color: C.brand, fontSize: 16))),
                      Pill(listingStatusLabel[l.status]!),
                    ]),
                    Text('${categoryLabel[l.category]} · ${l.years}년 · ${l.area} · ${formatManwon(l.transferMin)}~${formatManwon(l.transferMax)}', style: const TextStyle(fontSize: 13, color: C.sub)),
                    Text('${l.owner?['name']} · ${l.owner?['email']}${l.owner?['phone'] != null ? ' · ${l.owner?['phone']}' : ''}', style: const TextStyle(fontSize: 13)),
                    Text('본 사람 ${l.viewCount} · 문의 ${l.inquiryCount}${l.featured ? ' · 광고 중' : ''}', style: const TextStyle(fontSize: 12, color: C.sub)),
                  ]),
                ),
            ]);
          }),
        ),
      ]);
}

class AdminListingScreen extends StatefulWidget {
  final int id;
  const AdminListingScreen({super.key, required this.id});
  @override
  State<AdminListingScreen> createState() => _AdminListingScreenState();
}

class _AdminListingScreenState extends State<AdminListingScreen> {
  Listing? l;
  Map<String, String> ver = {};
  final reason = TextEditingController();
  String? busy;

  @override
  void initState() {
    super.initState();
    load();
  }

  Future<void> load() async {
    final r = await context.read<Session>().api.get('/admin/listings/${widget.id}');
    final x = Listing.fromJson(r['listing'] as Json);
    if (mounted) {
      setState(() {
        l = x;
        ver = {...x.verification};
      });
    }
  }

  Future<void> review(String action) async {
    setState(() => busy = action);
    try {
      await context.read<Session>().api.post('/admin/listings/${widget.id}/review', {'action': action, if (reason.text.trim().isNotEmpty) 'reason': reason.text.trim()});
      reason.clear();
      await load();
    } catch (e) {
      if (mounted) snack(context, '$e');
    } finally {
      if (mounted) setState(() => busy = null);
    }
  }

  Future<void> saveVerification() async {
    setState(() => busy = 'ver');
    try {
      await context.read<Session>().api.put('/admin/listings/${widget.id}/verification', {'verification': ver, 'place': l!.place?.raw});
      if (mounted) snack(context, '저장했어요.');
      await load();
    } catch (e) {
      if (mounted) snack(context, '$e');
    } finally {
      if (mounted) setState(() => busy = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    final x = l;
    if (x == null) return Scaffold(appBar: AppBar(title: const Text('매물')), body: const Loading());
    final p = x.private!;
    const fieldLabel = {'reason': '넘기려는 이유', 'assets': '넘겨받을 수 있는 것', 'allowedUse': '가능한 업종', 'revenue': '매출', 'rent': '월세·보증금', 'landlord': '건물주'};
    return Scaffold(
      backgroundColor: C.mist,
      appBar: AppBar(title: Text('#${x.id} ${x.alias}'), actions: [TextButton(onPressed: () => push(context, ReportScreen(id: x.id)), child: const Text('리포트'))]),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        _card([
          Pill(listingStatusLabel[x.status]!),
          const SizedBox(height: 10),
          const Text('사장님 연락처', style: TextStyle(fontWeight: FontWeight.w700, color: C.brand)),
          Text('${x.owner?['name']} · ${x.owner?['email']}${x.owner?['phone'] != null ? ' · ${x.owner?['phone']}' : ''}'),
          const SizedBox(height: 10),
          const Text('비공개 정보', style: TextStyle(fontWeight: FontWeight.w700, color: C.brand)),
          Text('매출 ${p.revenue.isEmpty ? '없음' : p.revenue.map((r) => '${r.year}년 ${formatManwon(r.amount)}').join(' / ')} (자료 ${revenueDocsLabel[p.revenueDocs]})'),
          Text('보증금 ${p.deposit == null ? '-' : formatManwon(p.deposit!)} · 월세 ${p.monthlyRent == null ? '-' : formatManwon(p.monthlyRent!)}'),
          Text('건물주: ${landlordLabel[p.landlordState]} ${p.landlordNote}'),
        ]),
        if (x.status != 'closed')
          _card([
            const Text('심사', style: TextStyle(fontWeight: FontWeight.w700, color: C.brand)),
            const SizedBox(height: 8),
            TextField(controller: reason, decoration: const InputDecoration(hintText: '반려·내리기 이유 (사장님께 보여요)'), onChanged: (_) => setState(() {})),
            const SizedBox(height: 10),
            Row(children: [
              if (x.status != 'active') Expanded(child: Btn('승인', small: true, loading: busy == 'approve', onPressed: () => review('approve'))),
              if (x.status == 'pending') ...[
                const SizedBox(width: 8),
                Expanded(child: Btn('반려', small: true, kind: BtnKind.outline, loading: busy == 'reject', onPressed: reason.text.trim().isEmpty ? null : () => review('reject'))),
              ],
              if (x.status == 'active') Expanded(child: Btn('내리기', small: true, kind: BtnKind.danger, loading: busy == 'takedown', onPressed: reason.text.trim().isEmpty ? null : () => review('takedown'))),
            ]),
          ]),
        _card([
          const Text('확인 표시', style: TextStyle(fontWeight: FontWeight.w700, color: C.brand)),
          const Text("자료로 확인한 항목은 '확인함'으로.", style: TextStyle(fontSize: 13, color: C.sub)),
          for (final f in verifiableFields) ...[
            const SizedBox(height: 10),
            Text(fieldLabel[f]!, style: const TextStyle(fontWeight: FontWeight.w600)),
            const SizedBox(height: 6),
            ChoiceGroup<String>(columns: 3, options: [for (final st in ['verified', 'stated', 'unknown']) Choice(st, statusLabel[st]!)], isOn: (v) => ver[f] == v, onTap: (v) => setState(() => ver[f] = v)),
          ],
          const SizedBox(height: 12),
          const Text("'자리와 평판'(유동 인구·리뷰)은 웹 관리자 화면에서 입력해요.", style: TextStyle(fontSize: 12, color: C.sub)),
          const SizedBox(height: 8),
          Btn('확인 표시 저장', small: true, kind: BtnKind.dark, loading: busy == 'ver', onPressed: saveVerification),
        ]),
      ]),
    );
  }
}

class _Ads extends StatelessWidget {
  const _Ads();
  @override
  Widget build(BuildContext context) => _Load('/admin/ads', (context, d, reload) {
        final orders = (d['orders'] as List).map((o) => AdOrder(o as Json)).toList();
        if (orders.isEmpty) return ListView(children: const [EmptyView('광고 신청이 없어요')]);
        Future<void> act(int id, String action) async {
          try {
            await context.read<Session>().api.post('/admin/ads/$id', {'action': action});
            reload();
          } catch (e) {
            if (context.mounted) snack(context, '$e');
          }
        }

        return ListView(padding: const EdgeInsets.all(16), children: [
          for (final o in orders)
            _card([
              Row(children: [
                Expanded(child: Text(o.listingAlias, style: const TextStyle(fontWeight: FontWeight.w700, color: C.brand))),
                Pill(adStatusLabel[o.status]!, bg: o.status == 'requested' ? C.accent : C.mist, fg: o.status == 'requested' ? Colors.white : C.sub),
              ]),
              Text('${o.days}일 · ${formatWon(o.amountWon)} · ${o.ownerName} (${o.ownerEmail})', style: const TextStyle(fontSize: 13)),
              if (o.status == 'requested') ...[
                const SizedBox(height: 10),
                Row(children: [
                  Expanded(child: Btn('취소', small: true, kind: BtnKind.ghost, onPressed: () => act(o.id, 'cancel'))),
                  const SizedBox(width: 8),
                  Expanded(flex: 2, child: Btn('입금 확인 → 노출 시작', small: true, onPressed: () => act(o.id, 'confirm'))),
                ]),
              ],
            ]),
        ]);
      });
}

class _Fees extends StatelessWidget {
  const _Fees();
  @override
  Widget build(BuildContext context) => _Load('/admin/fees', (context, d, reload) {
        final fees = (d['fees'] as List).map((f) => FeeRecord(f as Json)).toList();
        if (fees.isEmpty) return ListView(children: const [EmptyView('아직 성사된 거래가 없어요')]);
        Future<void> setStatus(int id, String status) async {
          try {
            await context.read<Session>().api.post('/admin/fees/$id', {'status': status});
            reload();
          } catch (e) {
            if (context.mounted) snack(context, '$e');
          }
        }

        return ListView(padding: const EdgeInsets.all(16), children: [
          for (final f in fees)
            _card([
              Row(children: [
                Expanded(child: Text('${f.listingAlias} · ${payerLabel[f.payer]}', style: const TextStyle(fontWeight: FontWeight.w700, color: C.brand))),
                Pill(feeStatusLabel[f.status]!, bg: f.status == 'pending' || f.status == 'invoiced' ? C.accent : C.mist, fg: f.status == 'pending' || f.status == 'invoiced' ? Colors.white : C.sub),
              ]),
              Text('${formatWon(f.amountWon)} · 양도대금 ${formatManwon(f.dealPrice)} × ${f.ratePercent}%'),
              Text('${f.payerName} · ${f.payerEmail}${f.payerPhone != null ? ' · ${f.payerPhone}' : ''}', style: const TextStyle(fontSize: 12, color: C.sub)),
              if (f.status == 'pending' || f.status == 'invoiced') ...[
                const SizedBox(height: 10),
                Row(children: [
                  if (f.status == 'pending') Expanded(child: Btn('청구함', small: true, kind: BtnKind.outline, onPressed: () => setStatus(f.id, 'invoiced'))),
                  const SizedBox(width: 6),
                  Expanded(child: Btn('입금 확인', small: true, onPressed: () => setStatus(f.id, 'paid'))),
                  const SizedBox(width: 6),
                  Expanded(child: Btn('면제', small: true, kind: BtnKind.ghost, onPressed: () => setStatus(f.id, 'waived'))),
                ]),
              ],
            ]),
        ]);
      });
}

class _Users extends StatelessWidget {
  const _Users();
  @override
  Widget build(BuildContext context) => _Load('/admin/users', (context, d, _) {
        final users = (d['users'] as List).cast<Json>();
        return ListView(padding: const EdgeInsets.all(16), children: [
          const Text('관리자 권한은 서버에서 ./deploy/scripts/admin.sh prod grant <이메일> 로 줘요.', style: TextStyle(fontSize: 12, color: C.sub)),
          const SizedBox(height: 8),
          for (final u in users)
            _card([
              Text('${u['name']}  ${roleLabel[u['role']]}', style: const TextStyle(fontWeight: FontWeight.w700, color: C.brand)),
              Text('${u['email']}${u['phone'] != null ? ' · ${u['phone']}' : ''}', style: const TextStyle(fontSize: 13)),
              Text('매물 ${u['listingCount']} · 대화 ${u['conversationCount']}', style: const TextStyle(fontSize: 12, color: C.sub)),
            ]),
        ]);
      });
}
