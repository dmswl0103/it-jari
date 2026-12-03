// 내 정보 — 이름·연락처 고치기, 비밀번호 바꾸기, 로그아웃, 회원 탈퇴
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/domain.dart';
import '../core/models.dart';
import '../core/session.dart';
import '../ui/theme.dart';
import '../ui/widgets.dart';
import 'legal.dart';
import 'match.dart';

class MyScreen extends StatelessWidget {
  const MyScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final s = context.watch<Session>();
    final u = s.user;
    if (u == null) return const SizedBox.shrink();
    return Scaffold(
      appBar: AppBar(title: const Text('내 정보')),
      body: ListView(padding: const EdgeInsets.all(20), children: [
        Container(
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(color: C.brand, borderRadius: BorderRadius.circular(24)),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(roleLabel[u.role]!, style: const TextStyle(color: Colors.white70, fontSize: 13)),
            Text(u.name, style: const TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.w800)),
            Text(u.email, style: const TextStyle(color: Colors.white70)),
            if (u.phone != null) Text(u.phone!, style: const TextStyle(color: Colors.white70)),
          ]),
        ),
        const SizedBox(height: 16),
        if (s.isSeeker) ListTile(title: const Text('내 조건'), trailing: const Icon(Icons.chevron_right), onTap: () => push(context, const MatchScreen())),
        ListTile(title: const Text('이름·연락처 고치기'), trailing: const Icon(Icons.chevron_right), onTap: () => push(context, const _ProfileScreen())),
        ListTile(title: const Text('비밀번호 바꾸기'), trailing: const Icon(Icons.chevron_right), onTap: () => push(context, const _PasswordScreen())),
        ListTile(title: const Text('이용약관'), trailing: const Icon(Icons.chevron_right), onTap: () => push(context, const TermsScreen())),
        ListTile(title: const Text('개인정보처리방침'), trailing: const Icon(Icons.chevron_right), onTap: () => push(context, const PrivacyScreen())),
        const SizedBox(height: 16),
        Btn('로그아웃', kind: BtnKind.outline, onPressed: () => s.logout()),
        TextButton(onPressed: () => push(context, const _DeleteScreen()), child: const Text('회원 탈퇴', style: TextStyle(color: C.sub, decoration: TextDecoration.underline))),
      ]),
    );
  }
}

class _ProfileScreen extends StatefulWidget {
  const _ProfileScreen();
  @override
  State<_ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<_ProfileScreen> {
  late final s = context.read<Session>();
  late final name = TextEditingController(text: s.user?.name);
  late final phone = TextEditingController(text: s.user?.phone ?? '');
  bool busy = false;
  String? error;

  Future<void> save() async {
    setState(() => busy = true);
    try {
      final r = await s.api.patch('/me', {'name': name.text.trim(), 'phone': phone.text.trim()});
      s.setUser(User.fromJson(r['user'] as Json));
      if (mounted) Navigator.pop(context);
    } catch (e) {
      setState(() => error = '$e');
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('이름·연락처 고치기')),
        body: ListView(padding: const EdgeInsets.all(20), children: [
          Labeled('이름 또는 닉네임', child: TextField(controller: name, maxLength: 20, decoration: const InputDecoration(counterText: ''))),
          Labeled('휴대폰 번호', hint: '선택', child: TextField(controller: phone, keyboardType: TextInputType.phone, decoration: const InputDecoration(hintText: '010-0000-0000'))),
          if (error != null) ErrorBox(error!),
          const SizedBox(height: 8),
          Btn('저장', kind: BtnKind.dark, loading: busy, onPressed: save),
        ]),
      );
}

class _PasswordScreen extends StatefulWidget {
  const _PasswordScreen();
  @override
  State<_PasswordScreen> createState() => _PasswordScreenState();
}

class _PasswordScreenState extends State<_PasswordScreen> {
  final cur = TextEditingController();
  final next = TextEditingController();
  bool busy = false;
  String? error;

  @override
  void initState() {
    super.initState();
    next.addListener(() => setState(() {}));
    cur.addListener(() => setState(() {}));
  }

  Future<void> save() async {
    final s = context.read<Session>();
    setState(() => busy = true);
    try {
      final r = await s.api.post('/me/password', {'current': cur.text, 'next': next.text});
      await s.api.saveTokens(r); // 다른 기기는 로그아웃, 이 기기는 새 토큰
      if (mounted) {
        snack(context, '바꿨어요. 다른 기기에서는 다시 로그인해야 해요.');
        Navigator.pop(context);
      }
    } catch (e) {
      setState(() => error = '$e');
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('비밀번호 바꾸기')),
        body: ListView(padding: const EdgeInsets.all(20), children: [
          Labeled('지금 비밀번호', child: TextField(controller: cur, obscureText: true)),
          Labeled('새 비밀번호',
              hint: '8자 이상, 영문과 숫자',
              error: next.text.isNotEmpty && !passwordOk(next.text) ? '8자 이상, 영문과 숫자를 함께 넣어 주세요.' : null,
              child: TextField(controller: next, obscureText: true)),
          if (error != null) ErrorBox(error!),
          const SizedBox(height: 8),
          Btn('바꾸기', kind: BtnKind.dark, loading: busy, onPressed: cur.text.isNotEmpty && passwordOk(next.text) ? save : null),
        ]),
      );
}

class _DeleteScreen extends StatefulWidget {
  const _DeleteScreen();
  @override
  State<_DeleteScreen> createState() => _DeleteScreenState();
}

class _DeleteScreenState extends State<_DeleteScreen> {
  final pw = TextEditingController();
  bool busy = false;
  String? error;

  Future<void> remove() async {
    final s = context.read<Session>();
    setState(() => busy = true);
    try {
      await s.api.delete('/me', {'password': pw.text});
      await s.logout();
      if (mounted) Navigator.pop(context);
    } catch (e) {
      setState(() => error = '$e');
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('회원 탈퇴')),
        body: ListView(padding: const EdgeInsets.all(20), children: [
          const Text('탈퇴하면 이름·연락처가 지워지고 다시 로그인할 수 없어요. 올린 가게는 내려가고, 진행 중인 대화는 마무리돼요. 정산이 필요한 거래 기록은 법에 따라 보관돼요.',
              style: TextStyle(height: 1.5)),
          const SizedBox(height: 16),
          TextField(controller: pw, obscureText: true, decoration: const InputDecoration(hintText: '비밀번호 확인'), onChanged: (_) => setState(() {})),
          const SizedBox(height: 12),
          if (error != null) ErrorBox(error!),
          const SizedBox(height: 8),
          Btn('탈퇴하기', kind: BtnKind.danger, loading: busy, onPressed: pw.text.isEmpty ? null : remove),
        ]),
      );
}
