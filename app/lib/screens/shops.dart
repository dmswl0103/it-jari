// 가게 찾기 — 이름 없는 요약. 상위 노출(광고) 가게는 맨 위에 '광고' 표시.
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/domain.dart';
import '../core/match.dart';
import '../core/models.dart';
import '../core/session.dart';
import '../ui/theme.dart';
import '../ui/widgets.dart';
import 'match.dart';
import 'report.dart';

class ShopsScreen extends StatefulWidget {
  const ShopsScreen({super.key});
  @override
  State<ShopsScreen> createState() => _ShopsScreenState();
}

class _ShopsScreenState extends State<ShopsScreen> {
  List<Listing>? listings;
  Preferences? prefs;
  String? error;

  @override
  void initState() {
    super.initState();
    load();
  }

  Future<void> load() async {
    final s = context.read<Session>();
    try {
      final r = await s.api.get('/listings');
      final p = await s.loadPreferences();
      if (!mounted) return;
      setState(() {
        listings = (r['listings'] as List).map((j) => Listing.fromJson(j as Json)).toList();
        prefs = p;
        error = null;
      });
    } catch (e) {
      if (mounted) setState(() => error = '$e');
    }
  }

  @override
  Widget build(BuildContext context) {
    final results = listings == null ? <MatchResult>[] : rankListings(listings!, prefs);
    return Scaffold(
      backgroundColor: C.mist,
      appBar: AppBar(title: const Text('가게 찾기')),
      body: RefreshIndicator(
        onRefresh: load,
        child: ListView(padding: const EdgeInsets.all(20), children: [
          if (prefs != null)
            Row(children: [
              Expanded(
                child: Text.rich(TextSpan(children: [
                  const TextSpan(text: '조건에 맞는 가게 '),
                  TextSpan(text: '${results.length}곳', style: const TextStyle(color: C.accent)),
                ]), style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w700, color: C.brand)),
              ),
              TextButton(onPressed: () async { if (await push<bool>(context, const MatchScreen()) == true) load(); }, child: const Text('조건 바꾸기')),
            ])
          else
            InkWell(
              onTap: () async {
                if (await push<bool>(context, const MatchScreen()) == true) load();
              },
              borderRadius: BorderRadius.circular(16),
              child: Container(
                padding: const EdgeInsets.all(18),
                decoration: BoxDecoration(color: C.brand, borderRadius: BorderRadius.circular(16)),
                child: const Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('내 조건을 알려 주세요', style: TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.w700)),
                  SizedBox(height: 2),
                  Text('네 가지만 고르면 잘 맞는 순서로 보여 드려요 →', style: TextStyle(color: Colors.white70, fontSize: 13)),
                ]),
              ),
            ),
          const SizedBox(height: 6),
          const Text('처음에는 가게 이름 없이 요약만 보여 드려요.', style: TextStyle(color: C.sub, fontSize: 13)),
          const SizedBox(height: 16),
          if (error != null) ErrorBox(error!, onRetry: load),
          if (listings == null && error == null) const Loading(),
          if (listings != null && results.isEmpty) const EmptyView('아직 올라온 가게가 없어요', body: '확인을 마친 가게가 곧 올라와요.'),
          for (var i = 0; i < results.length; i++) ShopCard(results[i], top: i == 0 && prefs != null && !results[i].listing.featured, onChanged: load),
        ]),
      ),
    );
  }
}

class ShopCard extends StatelessWidget {
  final MatchResult r;
  final bool top;
  final VoidCallback onChanged;
  const ShopCard(this.r, {super.key, required this.top, required this.onChanged});

  @override
  Widget build(BuildContext context) {
    final l = r.listing;
    return GestureDetector(
      onTap: () async {
        await push(context, ReportScreen(id: l.id));
        onChanged();
      },
      child: Container(
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(24),
          border: Border.all(color: l.featured ? C.accent.withValues(alpha: 0.5) : (top ? C.brand : Colors.transparent), width: 2),
        ),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          if (r.score != null || l.featured) ...[
            Row(children: [
              if (r.score != null) ...[
                SizedBox(
                  width: 32,
                  height: 32,
                  child: CircularProgressIndicator(value: r.score! / 100, strokeWidth: 4, color: C.brand, backgroundColor: C.line),
                ),
                const SizedBox(width: 10),
                Text('내 조건과 ${r.score}% 맞아요', style: const TextStyle(fontWeight: FontWeight.w700, color: C.brand)),
              ],
              const Spacer(),
              if (l.featured) const Pill('광고', fg: C.accent, outline: true) else if (top) const Pill('가장 잘 맞아요', bg: C.brand, fg: Colors.white),
            ]),
            if (r.reason != null) Padding(padding: const EdgeInsets.only(top: 6), child: Text(r.reason!, style: const TextStyle(fontSize: 13, color: C.sub))),
            const Divider(height: 28, color: C.line),
          ],
          Text(l.alias, style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w700, color: C.brand)),
          const SizedBox(height: 4),
          Text('${categoryLabel[l.category]} · ${l.years}년 · 연 매출 ${l.revenueBand}', style: const TextStyle(fontSize: 14)),
          const SizedBox(height: 2),
          Text('📍 ${l.area} ${l.areaDetail}', style: const TextStyle(fontSize: 13, color: C.sub)),
          Text('예상 양도대금 ${formatManwon(l.transferMin)}~${formatManwon(l.transferMax)}', style: const TextStyle(fontSize: 13, color: C.sub)),
          const SizedBox(height: 10),
          ModeBadges(l.modes),
          if (l.ownerNote.isNotEmpty)
            Container(
              width: double.infinity,
              margin: const EdgeInsets.only(top: 14),
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(color: C.mist, borderRadius: BorderRadius.circular(16)),
              child: Text.rich(TextSpan(children: [
                const TextSpan(text: '사장님 한마디 ', style: TextStyle(fontWeight: FontWeight.w600, color: C.brand)),
                TextSpan(text: '“${l.ownerNote}”'),
              ]), style: const TextStyle(fontSize: 14, height: 1.5)),
            ),
        ]),
      ),
    );
  }
}
