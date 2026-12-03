// 내 조건 — 질문 네 개
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/domain.dart';
import '../core/models.dart';
import '../core/session.dart';
import '../ui/theme.dart';
import '../ui/widgets.dart';

class MatchScreen extends StatefulWidget {
  const MatchScreen({super.key});
  @override
  State<MatchScreen> createState() => _MatchScreenState();
}

class _MatchScreenState extends State<MatchScreen> {
  String? category, mode, budget, residence;
  bool busy = false;
  String? error;

  @override
  void initState() {
    super.initState();
    context.read<Session>().loadPreferences().then((p) {
      if (p != null && mounted) {
        setState(() {
          category = p.category;
          mode = p.mode;
          budget = p.budget;
          residence = p.residence;
        });
      }
    });
  }

  int get answered => [category, mode, budget, residence].where((v) => v != null).length;

  Future<void> submit() async {
    final s = context.read<Session>();
    setState(() => busy = true);
    try {
      final p = Preferences(category: category!, mode: mode!, budget: budget!, residence: residence!);
      await s.savePreferences(p);
      s.api.track('match_submit', p.toJson());
      if (mounted) Navigator.of(context).pop(true);
    } catch (e) {
      setState(() => error = '$e');
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Widget q(int n, String title, Widget child) => Padding(
        padding: const EdgeInsets.only(bottom: 28),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text.rich(TextSpan(children: [
            TextSpan(text: '$n  ', style: const TextStyle(color: C.accent)),
            TextSpan(text: title),
          ]), style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700, color: C.brand)),
          const SizedBox(height: 12),
          child,
        ]),
      );

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('내 조건 알려 주기')),
      body: ListView(padding: const EdgeInsets.all(20), children: [
        const Text('네 가지만 눌러 주시면 맞는 가게를 찾아 드려요.', style: TextStyle(color: C.sub, fontSize: 15)),
        const SizedBox(height: 20),
        if (error != null) ErrorBox(error!),
        q(1, '하고 싶은 일', ChoiceGroup<String>(options: [for (final e in wantCategoryLabel.entries) Choice(e.key, e.value)], isOn: (v) => v == category, onTap: (v) => setState(() => category = v))),
        q(2, '잇는 방식', ChoiceGroup<String>(columns: 1, options: [for (final (v, l, h) in modeOptions) Choice(v, l, h)], isOn: (v) => v == mode, onTap: (v) => setState(() => mode = v))),
        q(3, '준비한 돈', ChoiceGroup<String>(columns: 1, options: [for (final e in budgetLabel.entries) Choice(e.key, e.value)], isOn: (v) => v == budget, onTap: (v) => setState(() => budget = v))),
        q(4, '강화에 사나요?', ChoiceGroup<String>(columns: 1, options: [for (final e in residenceLabel.entries) Choice(e.key, e.value)], isOn: (v) => v == residence, onTap: (v) => setState(() => residence = v))),
      ]),
      bottomNavigationBar: BottomBar(children: [
        Btn(answered == 4 ? '맞는 가게 보기' : '${4 - answered}개만 더 골라 주세요', loading: busy, onPressed: answered == 4 ? submit : null),
      ]),
    );
  }
}
