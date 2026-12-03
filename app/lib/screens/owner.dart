// 사장님 — 내 가게, 가게 올리기/고치기, 상위 노출 신청
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/domain.dart';
import '../core/models.dart';
import '../core/session.dart';
import '../ui/theme.dart';
import '../ui/widgets.dart';
import 'report.dart';

class OwnerListingsScreen extends StatefulWidget {
  const OwnerListingsScreen({super.key});
  @override
  State<OwnerListingsScreen> createState() => _OwnerListingsScreenState();
}

class _OwnerListingsScreenState extends State<OwnerListingsScreen> {
  List<Listing>? list;
  String? error;

  @override
  void initState() {
    super.initState();
    load();
  }

  Future<void> load() async {
    try {
      final r = await context.read<Session>().api.get('/my/listings');
      if (mounted) setState(() => list = (r['listings'] as List).map((j) => Listing.fromJson(j as Json)).toList());
    } catch (e) {
      if (mounted) setState(() => error = '$e');
    }
  }

  Future<void> setStatus(Listing l, String status) async {
    try {
      await context.read<Session>().api.post('/listings/${l.id}/status', {'status': status});
      load();
    } catch (e) {
      if (mounted) snack(context, '$e');
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: C.mist,
      appBar: AppBar(title: const Text('내 가게'), actions: [
        TextButton.icon(
          onPressed: () async {
            await push(context, const ListingFormScreen());
            load();
          },
          icon: const Icon(Icons.add, color: C.accent),
          label: const Text('올리기', style: TextStyle(color: C.accent, fontWeight: FontWeight.w700)),
        ),
      ]),
      body: RefreshIndicator(
        onRefresh: load,
        child: ListView(padding: const EdgeInsets.all(16), children: [
          if (error != null) ErrorBox(error!, onRetry: load),
          if (list == null && error == null) const Loading(),
          if (list != null && list!.isEmpty)
            EmptyView('아직 올린 가게가 없어요',
                body: '처음에는 이름 없이 요약만 올라가요. 코디네이터가 확인한 뒤 목록에 보여요.\n못 넘기면 비용은 0원이에요.',
                action: Btn('가게 올리기', onPressed: () async {
                  await push(context, const ListingFormScreen());
                  load();
                })),
          for (final l in list ?? <Listing>[]) _card(l),
        ]),
      ),
    );
  }

  Widget _card(Listing l) {
    final until = l.featuredUntil == null ? null : DateTime.parse(l.featuredUntil!).toLocal();
    final featuring = until != null && until.isAfter(DateTime.now());
    Widget stat(String k, String v) => Expanded(
          child: Container(
            margin: const EdgeInsets.symmetric(horizontal: 3),
            padding: const EdgeInsets.symmetric(vertical: 8),
            decoration: BoxDecoration(color: C.mist, borderRadius: BorderRadius.circular(12)),
            child: Column(children: [
              Text(k, style: const TextStyle(fontSize: 11, color: C.sub)),
              Text(v, style: const TextStyle(fontWeight: FontWeight.w700, color: C.brand)),
            ]),
          ),
        );
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(24)),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Expanded(
            child: InkWell(
              onTap: () => push(context, ReportScreen(id: l.id)),
              child: Text(l.alias, style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w700, color: C.brand)),
            ),
          ),
          Pill(listingStatusLabel[l.status]!, bg: l.status == 'active' ? C.brand : (l.status == 'rejected' ? C.dangerSoft : C.mist), fg: l.status == 'active' ? Colors.white : (l.status == 'rejected' ? C.danger : C.sub)),
        ]),
        Text('${categoryLabel[l.category]} · ${l.years}년 · ${l.area}', style: const TextStyle(color: C.sub, fontSize: 13)),
        if (l.status == 'pending') _note('코디네이터가 찾아뵙고 확인한 뒤 목록에 올려 드려요.'),
        if (l.status == 'rejected' && l.rejectReason != null) _note('고쳐 주세요: ${l.rejectReason}', danger: true),
        if (l.status == 'paused' && l.rejectReason != null) _note('관리자가 잠시 내렸어요: ${l.rejectReason}'),
        const SizedBox(height: 12),
        Row(children: [
          stat('본 사람', '${l.viewCount}'),
          stat('문의', '${l.inquiryCount}'),
          stat('상위 노출', featuring ? '~${until.month}.${until.day}' : (l.pendingAd ? '입금 확인 중' : '없음')),
        ]),
        const SizedBox(height: 12),
        Row(children: [
          Expanded(
            child: Btn('고치기', small: true, kind: BtnKind.outline, onPressed: l.status == 'closed'
                ? null
                : () async {
                    await push(context, ListingFormScreen(id: l.id));
                    load();
                  }),
          ),
          const SizedBox(width: 8),
          if (l.status == 'active')
            Expanded(
              child: Btn('상위 노출', small: true, icon: Icons.campaign_outlined, onPressed: () async {
                await push(context, PromoteScreen(listingId: l.id));
                load();
              }),
            ),
        ]),
        if (l.status != 'closed')
          Row(mainAxisAlignment: MainAxisAlignment.center, children: [
            if (l.status == 'active') TextButton(onPressed: () => setStatus(l, 'paused'), child: const Text('잠시 내리기', style: TextStyle(color: C.sub))),
            if (l.status == 'paused' && l.rejectReason == null) TextButton(onPressed: () => setStatus(l, 'active'), child: const Text('다시 올리기')),
            TextButton(
              onPressed: () async {
                final ok = await showDialog<bool>(
                  context: context,
                  builder: (d) => AlertDialog(
                    title: const Text('거래를 끝낼까요?'),
                    content: const Text('목록에서 완전히 내려가요.'),
                    actions: [
                      TextButton(onPressed: () => Navigator.pop(d, false), child: const Text('아니요')),
                      TextButton(onPressed: () => Navigator.pop(d, true), child: const Text('끝내기', style: TextStyle(color: C.danger))),
                    ],
                  ),
                );
                if (ok == true) setStatus(l, 'closed');
              },
              child: const Text('거래 끝내기', style: TextStyle(color: C.sub)),
            ),
          ]),
      ]),
    );
  }

  Widget _note(String t, {bool danger = false}) => Container(
        width: double.infinity,
        margin: const EdgeInsets.only(top: 10),
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(color: danger ? C.dangerSoft : C.mist, borderRadius: BorderRadius.circular(14)),
        child: Text(t, style: TextStyle(fontSize: 14, color: danger ? C.danger : C.ink)),
      );
}

class ListingFormScreen extends StatefulWidget {
  final int? id;
  const ListingFormScreen({super.key, this.id});
  @override
  State<ListingFormScreen> createState() => _ListingFormScreenState();
}

class _ListingFormScreenState extends State<ListingFormScreen> {
  final years = DateTime.now().year;
  late final revYears = [years - 3, years - 2, years - 1];
  final c = <String, TextEditingController>{};
  String? category, area, revenueBand, handoverWhen, landlordState, revenueDocs;
  List<String> modesSel = [], convertible = [];
  bool loading = false, busy = false;
  String? error, done;

  TextEditingController t(String k) => c.putIfAbsent(k, () => TextEditingController()..addListener(() => setState(() {})));
  int n(String k) => int.tryParse(t(k).text.replaceAll(RegExp(r'[^\d]'), '')) ?? 0;

  @override
  void initState() {
    super.initState();
    if (widget.id != null) _load();
  }

  Future<void> _load() async {
    setState(() => loading = true);
    try {
      final r = await context.read<Session>().api.get('/my/listings');
      final j = (r['listings'] as List).cast<Json>().firstWhere((x) => x['id'] == widget.id);
      final l = Listing.fromJson(j);
      final p = l.private!;
      t('alias').text = l.alias;
      t('years').text = '${l.years}';
      t('areaDetail').text = l.areaDetail;
      t('tMin').text = '${l.transferMin}';
      t('tMax').text = '${l.transferMax}';
      t('ownerNote').text = l.ownerNote;
      t('reason').text = l.reason;
      t('allowedUse').text = l.allowedUse;
      t('a.place').text = l.assets.place;
      t('a.regulars').text = l.assets.regulars;
      t('a.equipment').text = l.assets.equipment;
      t('a.knowhow').text = l.assets.knowhow;
      for (final rv in p.revenue) {
        t('rev.${rv.year}').text = '${rv.amount}';
      }
      t('deposit').text = p.deposit?.toString() ?? '';
      t('rent').text = p.monthlyRent?.toString() ?? '';
      t('landlordNote').text = p.landlordNote;
      setState(() {
        category = l.category;
        area = l.area;
        revenueBand = l.revenueBand;
        handoverWhen = l.handoverWhen;
        landlordState = p.landlordState;
        revenueDocs = p.revenueDocs;
        modesSel = [...l.modes];
        convertible = [...l.convertibleTo];
      });
    } catch (e) {
      setState(() => error = '$e');
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  List<String> get missing => [
        if (t('alias').text.trim().length < 2) '별칭',
        if (category == null) '업종',
        if (t('years').text.isEmpty) '햇수',
        if (area == null) '위치',
        if (revenueBand == null) '매출 구간',
        if (modesSel.isEmpty) '잇는 방식',
        if (t('tMax').text.isEmpty || n('tMin') > n('tMax')) '양도대금',
        if (handoverWhen == null) '넘기는 시기',
        if (landlordState == null) '건물주',
        if (revenueDocs == null) '매출 자료',
      ];

  Future<void> submit() async {
    final api = context.read<Session>().api;
    final body = {
      'alias': t('alias').text.trim(),
      'category': category,
      'convertibleTo': convertible.isEmpty ? [category] : convertible,
      'years': n('years'),
      'area': area,
      'areaDetail': t('areaDetail').text.trim(),
      'revenueBand': revenueBand,
      'modes': modesSel,
      'transferMin': n('tMin'),
      'transferMax': n('tMax'),
      'handoverWhen': handoverWhen,
      'ownerNote': t('ownerNote').text.trim(),
      'reason': t('reason').text.trim(),
      'assets': {for (final k in ['place', 'regulars', 'equipment', 'knowhow']) k: t('a.$k').text.trim()},
      'allowedUse': t('allowedUse').text.trim(),
      'revenue': [for (final y in revYears) if (t('rev.$y').text.isNotEmpty) {'year': y, 'amount': n('rev.$y')}],
      'deposit': t('deposit').text.isEmpty ? null : n('deposit'),
      'monthlyRent': t('rent').text.isEmpty ? null : n('rent'),
      'landlordState': landlordState,
      'landlordNote': t('landlordNote').text.trim(),
      'revenueDocs': revenueDocs,
    };
    setState(() {
      busy = true;
      error = null;
    });
    try {
      final r = widget.id == null ? await api.post('/listings', body) : await api.put('/listings/${widget.id}', body);
      if (widget.id == null) api.track('listing_submit', {'category': category, 'area': area});
      setState(() => done = r['status'] as String);
    } catch (e) {
      setState(() => error = '$e');
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Widget field(String key, {String? hint, String? suffix, bool number = false, int maxLines = 1, int? maxLength}) => TextField(
        key: Key('form-$key'),
        controller: t(key),
        keyboardType: number ? TextInputType.number : (maxLines > 1 ? TextInputType.multiline : TextInputType.text),
        maxLines: maxLines,
        maxLength: maxLength,
        decoration: InputDecoration(hintText: hint, suffixText: suffix, counterText: ''),
      );

  Widget dropdown(List<String> items, String? value, String hint, ValueChanged<String?> onChanged, String key) => DropdownButtonFormField<String>(
        key: Key('form-$key'),
        initialValue: value,
        hint: Text(hint),
        isExpanded: true,
        items: [for (final i in items) DropdownMenuItem(value: i, child: Text(i))],
        onChanged: (v) => setState(() => onChanged(v)),
      );

  @override
  Widget build(BuildContext context) {
    final title = widget.id == null ? '가게 올리기' : '가게 고치기';
    if (done != null) {
      return Scaffold(
        appBar: AppBar(title: Text(title), automaticallyImplyLeading: false),
        body: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(children: [
            const SizedBox(height: 40),
            const CircleAvatar(radius: 32, backgroundColor: C.brand, child: Icon(Icons.check, color: Colors.white, size: 32)),
            const SizedBox(height: 20),
            Text(widget.id == null ? '등록 신청을 받았어요.' : '고친 내용을 저장했어요.', style: const TextStyle(fontSize: 23, fontWeight: FontWeight.w800, color: C.brand)),
            const SizedBox(height: 10),
            Text(done == 'pending' ? '코디네이터가 찾아뵙고 확인한 뒤 목록에 올려 드려요.' : '바뀐 내용이 바로 보여요.', textAlign: TextAlign.center),
            const SizedBox(height: 20),
            const Pill('못 넘기면 비용은 0원이에요.', bg: C.accentSoft, fg: C.accent),
          ]),
        ),
        bottomNavigationBar: BottomBar(children: [Btn('내 가게로', kind: BtnKind.outline, onPressed: () => Navigator.pop(context))]),
      );
    }
    if (loading) return Scaffold(appBar: AppBar(title: Text(title)), body: const Loading());
    final miss = missing;

    return Scaffold(
      appBar: AppBar(title: Text(title)),
      body: ListView(padding: const EdgeInsets.all(20), children: [
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(color: C.mist, borderRadius: BorderRadius.circular(16)),
          child: const Text('사장님 대신 상인회 간사님이나 가족이 입력해도 돼요. 실제 상호·전화번호는 적지 마세요.', style: TextStyle(height: 1.5)),
        ),
        const SizedBox(height: 24),
        const Text('누구나 보는 요약', style: TextStyle(fontSize: 19, fontWeight: FontWeight.w800, color: C.brand)),
        const SizedBox(height: 14),
        Labeled('가게 별칭', hint: '예: 강화읍 떡집 — 실제 상호 말고', child: field('alias', hint: '강화읍 떡집', maxLength: 30)),
        Labeled('업종', child: ChoiceGroup<String>(options: [for (final k in categories) Choice(k, categoryLabel[k]!)], isOn: (v) => v == category, onTap: (v) => setState(() {
              category = v;
              if (!convertible.contains(v)) convertible = [v, ...convertible];
            }))),
        Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Expanded(child: Labeled('가게를 한 햇수', child: field('years', hint: '30', suffix: '년', number: true))),
          const SizedBox(width: 12),
          Expanded(child: Labeled('위치', child: dropdown(areas, area, '읍·면', (v) => area = v, 'area'))),
        ]),
        Labeled('대략의 위치', hint: '선택 · 가게를 특정할 수 없게', child: field('areaDetail', hint: '풍물시장 근처', maxLength: 60)),
        Labeled('연 매출 구간', child: dropdown(revenueBands, revenueBand, '구간 선택', (v) => revenueBand = v, 'revenueBand')),
        Labeled('이어받는 방식', hint: '여러 개 골라도 돼요', child: ChoiceGroup<String>(options: [for (final m in modes) Choice(m, '${modeLabel[m]} 잇기')], isOn: modesSel.contains, onTap: (v) => setState(() => modesSel.contains(v) ? modesSel.remove(v) : modesSel.add(v)))),
        Labeled('이 자리에서 할 수 있는 업종', hint: '바꿔 잇기 매칭에 써요', child: ChoiceGroup<String>(options: [for (final k in categories) Choice(k, categoryLabel[k]!)], isOn: convertible.contains, onTap: (v) => setState(() => convertible.contains(v) ? convertible.remove(v) : convertible.add(v)))),
        Labeled('업종 관련 메모', hint: '선택', child: field('allowedUse', hint: '주류 판매는 따로 확인 필요', maxLength: 200)),
        Labeled('예상 양도대금 (권리금·설비 등)',
            error: t('tMax').text.isNotEmpty && n('tMin') > n('tMax') ? '최소가 최대보다 커요.' : null,
            child: Row(children: [
              Expanded(child: field('tMin', hint: '1500', suffix: '만 원부터', number: true)),
              const SizedBox(width: 8),
              Expanded(child: field('tMax', hint: '2500', suffix: '만 원까지', number: true)),
            ])),
        Labeled('넘기고 싶은 시기', child: ChoiceGroup<String>(options: [for (final w in handoverWhens) Choice(w, handoverLabel[w]!)], isOn: (v) => v == handoverWhen, onTap: (v) => setState(() => handoverWhen = v))),
        Labeled('사장님 한마디', hint: '목록에 보여요', child: field('ownerNote', hint: '단골분들이 계속 오실 수 있으면 좋겠어요.', maxLength: 200)),
        Labeled('가게를 넘기려는 이유', child: field('reason', hint: '몸이 힘들어졌어요. 이어받을 사람이 없어요.', maxLines: 4, maxLength: 2000)),
        Labeled('넘겨줄 수 있는 것', hint: '있는 것만', child: Column(children: [
          for (final (k, label, hint) in const [
            ('place', '자리', '시장 입구 1층 12평'),
            ('regulars', '단골', '명절 단체 주문 거래처 20여 곳'),
            ('equipment', '설비', '떡 기계·증기솥'),
            ('knowhow', '방식', '배합과 주문 받는 순서'),
          ])
            Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Row(children: [
                SizedBox(width: 40, child: Text(label, style: const TextStyle(fontWeight: FontWeight.w700, color: C.brand))),
                Expanded(child: field('a.$k', hint: hint, maxLength: 200)),
              ]),
            ),
        ])),
        const SizedBox(height: 12),
        const Text('정보 공개를 누른 청년에게만', style: TextStyle(fontSize: 19, fontWeight: FontWeight.w800, color: C.brand)),
        const Text("대화에서 사장님이 '정보 공개'를 눌러야 보여요.", style: TextStyle(color: C.sub, fontSize: 13)),
        const SizedBox(height: 14),
        Labeled('최근 매출', hint: '만 원 · 아는 해만', child: Row(children: [
          for (final y in revYears)
            Expanded(
              child: Padding(
                padding: const EdgeInsets.only(right: 6),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('$y년', style: const TextStyle(fontSize: 12, color: C.sub)),
                  field('rev.$y', hint: '12000', number: true),
                ]),
              ),
            ),
        ])),
        Labeled('매출 자료를 보여 줄 수 있나요?', child: ChoiceGroup<String>(options: [for (final d in revenueDocsValues) Choice(d, revenueDocsLabel[d]!)], isOn: (v) => v == revenueDocs, onTap: (v) => setState(() => revenueDocs = v))),
        Row(children: [
          Expanded(child: Labeled('보증금', child: field('deposit', hint: '3000', suffix: '만 원', number: true))),
          const SizedBox(width: 12),
          Expanded(child: Labeled('월세', child: field('rent', hint: '110', suffix: '만 원', number: true))),
        ]),
        Labeled('건물주와 이야기해 봤나요?', child: ChoiceGroup<String>(columns: 1, options: [for (final s in landlordStates) Choice(s, landlordLabel[s]!)], isOn: (v) => v == landlordState, onTap: (v) => setState(() => landlordState = v))),
        Labeled('건물주 관련 메모', hint: '선택', child: field('landlordNote', hint: '같은 조건으로 새 임차인과 계약할 생각이 있대요.', maxLength: 300)),
        if (error != null) ErrorBox(error!),
      ]),
      bottomNavigationBar: BottomBar(children: [
        if (miss.isNotEmpty) Padding(padding: const EdgeInsets.only(bottom: 8), child: Text('아직 안 고른 것: ${miss.join(', ')}', style: const TextStyle(fontSize: 13, color: C.sub))),
        Btn(widget.id == null ? '등록 신청' : '저장하기', key: const Key('form-submit'), loading: busy, onPressed: miss.isEmpty ? submit : null),
      ]),
    );
  }
}

class PromoteScreen extends StatefulWidget {
  final int listingId;
  const PromoteScreen({super.key, required this.listingId});
  @override
  State<PromoteScreen> createState() => _PromoteScreenState();
}

class _PromoteScreenState extends State<PromoteScreen> {
  String plan = 'week';
  List<AdOrder>? orders;
  String? bankInfo, error;
  bool busy = false;
  int? requestedWon;

  @override
  void initState() {
    super.initState();
    context.read<Session>().api.track('ad_view', {'listingId': widget.listingId});
    load();
  }

  Future<void> load() async {
    try {
      final r = await context.read<Session>().api.get('/listings/${widget.listingId}/ads');
      if (mounted) {
        setState(() {
          orders = (r['orders'] as List).map((o) => AdOrder(o as Json)).toList();
          bankInfo = r['bankInfo'] as String?;
        });
      }
    } catch (e) {
      if (mounted) setState(() => error = '$e');
    }
  }

  Future<void> submit() async {
    final api = context.read<Session>().api;
    setState(() => busy = true);
    try {
      final r = await api.post('/listings/${widget.listingId}/ads', {'plan': plan});
      api.track('ad_request', {'listingId': widget.listingId, 'plan': plan});
      setState(() => requestedWon = (r['amountWon'] as num).toInt());
      load();
    } catch (e) {
      if (mounted) snack(context, '$e');
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final pending = orders?.any((o) => o.status == 'requested') ?? false;
    String d(String? iso) {
      if (iso == null) return '';
      final x = DateTime.parse(iso).toLocal();
      return '${x.month}.${x.day}';
    }

    return Scaffold(
      appBar: AppBar(title: const Text('상위 노출')),
      body: ListView(padding: const EdgeInsets.all(20), children: [
        Container(
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(color: C.brand, borderRadius: BorderRadius.circular(24)),
          child: const Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('가게 찾기 목록 맨 위에', style: TextStyle(color: Colors.white70, fontSize: 13, fontWeight: FontWeight.w600)),
            SizedBox(height: 4),
            Text('더 많은 청년에게 먼저 보여요', style: TextStyle(color: Colors.white, fontSize: 21, fontWeight: FontWeight.w800)),
            SizedBox(height: 8),
            Text("'광고' 표시와 함께 목록 맨 위에 올라가요. 청년의 조건과 맞는 정도는 그대로 보여요.", style: TextStyle(color: Colors.white70, height: 1.5)),
          ]),
        ),
        const SizedBox(height: 20),
        if (requestedWon != null || pending)
          Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(border: Border.all(color: C.accent, width: 2), borderRadius: BorderRadius.circular(24)),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              const Text('신청을 받았어요', style: TextStyle(color: C.accent, fontWeight: FontWeight.w700, fontSize: 17)),
              const SizedBox(height: 8),
              const Text('아래 계좌로 입금해 주시면, 확인한 때부터 노출이 시작돼요.'),
              const SizedBox(height: 10),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(color: C.mist, borderRadius: BorderRadius.circular(16)),
                child: Text(bankInfo ?? '입금 계좌는 잇-자리가 문자로 따로 안내해 드려요.', style: const TextStyle(fontWeight: FontWeight.w600, color: C.brand)),
              ),
              if (requestedWon != null) Padding(padding: const EdgeInsets.only(top: 8), child: Text('입금할 금액 ${formatWon(requestedWon!)}', style: const TextStyle(color: C.sub))),
            ]),
          )
        else ...[
          const Text('기간 고르기', style: TextStyle(fontWeight: FontWeight.w700, color: C.brand, fontSize: 16)),
          const SizedBox(height: 10),
          ChoiceGroup<String>(
            columns: 1,
            options: [for (final e in adPlans.entries) Choice(e.key, '${e.value.label} · ${formatWon(e.value.priceWon)}', e.key == 'month' ? '하루 3,000원꼴' : null)],
            isOn: (v) => v == plan,
            onTap: (v) => setState(() => plan = v),
          ),
        ],
        const SizedBox(height: 24),
        const Text('신청 내역', style: TextStyle(fontWeight: FontWeight.w700, color: C.brand, fontSize: 16)),
        if (error != null) ErrorBox(error!, onRetry: load),
        if (orders != null && orders!.isEmpty) const Padding(padding: EdgeInsets.only(top: 8), child: Text('아직 없어요.', style: TextStyle(color: C.sub))),
        for (final o in orders ?? <AdOrder>[])
          ListTile(
            contentPadding: EdgeInsets.zero,
            title: Text('${adPlans[o.plan]?.label ?? '${o.days}일'} · ${formatWon(o.amountWon)}'),
            subtitle: o.startsAt == null ? null : Text('${d(o.startsAt)}~${d(o.endsAt)}'),
            trailing: Pill(adStatusLabel[o.status] ?? o.status, bg: o.status == 'active' ? C.accent : C.mist, fg: o.status == 'active' ? Colors.white : C.sub),
          ),
      ]),
      bottomNavigationBar: requestedWon == null && !pending
          ? BottomBar(children: [Btn('${formatWon(adPlans[plan]!.priceWon)} 신청하기', loading: busy, onPressed: submit)])
          : null,
    );
  }
}
