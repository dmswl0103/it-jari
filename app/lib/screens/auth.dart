// 로그인 / 회원가입
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/domain.dart';
import '../core/session.dart';
import '../ui/theme.dart';
import '../ui/widgets.dart';
import 'legal.dart';
import 'match.dart';
import 'owner.dart';

class LoginScreen extends StatefulWidget {
  /// 탭 안에 들어가면 뒤로 가기 없음
  final bool embedded;
  const LoginScreen({super.key, this.embedded = false});
  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final email = TextEditingController();
  final password = TextEditingController();
  bool busy = false;
  String? error;

  Future<void> submit() async {
    setState(() {
      busy = true;
      error = null;
    });
    try {
      await context.read<Session>().login(email.text.trim(), password.text);
      if (mounted && !widget.embedded) Navigator.of(context).pop(true);
    } catch (e) {
      setState(() => error = '$e');
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('로그인'), automaticallyImplyLeading: !widget.embedded),
      body: ListView(padding: const EdgeInsets.all(20), children: [
        Labeled('이메일',
            child: TextField(key: const Key('login-email'), controller: email, keyboardType: TextInputType.emailAddress, autofillHints: const [AutofillHints.email], decoration: const InputDecoration(hintText: 'you@example.com'))),
        Labeled('비밀번호', child: TextField(key: const Key('login-password'), controller: password, obscureText: true, onSubmitted: (_) => submit())),
        if (error != null) Padding(padding: const EdgeInsets.only(bottom: 12), child: ErrorBox(error!)),
        Btn('로그인', key: const Key('login-submit'), loading: busy, onPressed: submit),
        const SizedBox(height: 28),
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(color: C.mist, borderRadius: BorderRadius.circular(16)),
          child: Column(children: [
            const Text('아직 회원이 아니에요?'),
            const SizedBox(height: 12),
            Row(children: [
              Expanded(child: Btn('청년으로 가입', small: true, kind: BtnKind.outline, onPressed: () => push(context, const SignupScreen(role: 'seeker')))),
              const SizedBox(width: 8),
              Expanded(child: Btn('사장님으로 가입', small: true, kind: BtnKind.outline, onPressed: () => push(context, const SignupScreen(role: 'owner')))),
            ]),
          ]),
        ),
      ]),
    );
  }
}

class SignupScreen extends StatefulWidget {
  final String role;
  const SignupScreen({super.key, this.role = 'seeker'});
  @override
  State<SignupScreen> createState() => _SignupScreenState();
}

class _SignupScreenState extends State<SignupScreen> {
  late String role = widget.role;
  final name = TextEditingController();
  final email = TextEditingController();
  final password = TextEditingController();
  final phone = TextEditingController();
  bool agreeTerms = false, agreePrivacy = false, busy = false;
  String? error;

  @override
  void initState() {
    super.initState();
    for (final c in [name, email, password]) {
      c.addListener(() => setState(() {}));
    }
    context.read<Session>().api.track('signup_view', {'role': widget.role});
  }

  bool get ready => name.text.trim().isNotEmpty && email.text.contains('@') && passwordOk(password.text) && agreeTerms && agreePrivacy;

  Future<void> submit() async {
    setState(() {
      busy = true;
      error = null;
    });
    final s = context.read<Session>();
    try {
      await s.signup({
        'email': email.text.trim(),
        'password': password.text,
        'name': name.text.trim(),
        'role': role,
        if (phone.text.trim().isNotEmpty) 'phone': phone.text.trim(),
        'agreeTerms': true,
        'agreePrivacy': true,
      });
      s.api.track('signup_done', {'role': role});
      if (!mounted) return;
      final nav = Navigator.of(context);
      nav.popUntil((r) => r.isFirst);
      if (role == 'owner') {
        nav.push(MaterialPageRoute(builder: (_) => const ListingFormScreen()));
      } else {
        final local = await s.loadPreferences();
        if (local != null) {
          await s.savePreferences(local).catchError((_) {});
        } else {
          nav.push(MaterialPageRoute(builder: (_) => const MatchScreen()));
        }
      }
    } catch (e) {
      setState(() => error = '$e');
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('회원가입')),
      body: ListView(padding: const EdgeInsets.all(20), children: [
        Labeled('어떤 분이세요?',
            child: ChoiceGroup<String>(
              columns: 1,
              options: const [Choice('seeker', '가게를 이어받고 싶어요', '청년·예비 창업자'), Choice('owner', '가게를 넘기고 싶어요', '사장님 (간사님·가족이 대신 가입해도 돼요)')],
              isOn: (v) => v == role,
              onTap: (v) => setState(() => role = v),
            )),
        Labeled('이름 또는 닉네임',
            hint: role == 'seeker' ? '사장님께 이 이름으로 보여요' : '청년에게는 가게 별칭으로만 보여요',
            child: TextField(key: const Key('signup-name'), controller: name, maxLength: 20, decoration: const InputDecoration(counterText: ''))),
        Labeled('이메일', child: TextField(key: const Key('signup-email'), controller: email, keyboardType: TextInputType.emailAddress, decoration: const InputDecoration(hintText: 'you@example.com'))),
        Labeled('비밀번호',
            hint: '8자 이상, 영문과 숫자 함께',
            error: password.text.isNotEmpty && !passwordOk(password.text) ? '8자 이상, 영문과 숫자를 함께 넣어 주세요.' : null,
            child: TextField(key: const Key('signup-password'), controller: password, obscureText: true)),
        Labeled('휴대폰 번호', hint: role == 'owner' ? '선택 · 코디네이터가 확인 연락을 드려요' : '선택', child: TextField(controller: phone, keyboardType: TextInputType.phone, decoration: const InputDecoration(hintText: '010-0000-0000'))),
        Container(
          decoration: BoxDecoration(border: Border.all(color: C.line, width: 2), borderRadius: BorderRadius.circular(16)),
          child: Column(children: [
            CheckboxListTile(
              key: const Key('signup-agree-all'),
              value: agreeTerms && agreePrivacy,
              onChanged: (v) => setState(() => agreeTerms = agreePrivacy = v ?? false),
              title: const Text('모두 동의', style: TextStyle(fontWeight: FontWeight.w700, color: C.brand)),
              controlAffinity: ListTileControlAffinity.leading,
            ),
            const Divider(height: 1),
            CheckboxListTile(
              value: agreeTerms,
              onChanged: (v) => setState(() => agreeTerms = v ?? false),
              title: const Text('[필수] 이용약관에 동의해요', style: TextStyle(fontSize: 14)),
              secondary: TextButton(onPressed: () => push(context, const TermsScreen()), child: const Text('보기')),
              controlAffinity: ListTileControlAffinity.leading,
            ),
            CheckboxListTile(
              value: agreePrivacy,
              onChanged: (v) => setState(() => agreePrivacy = v ?? false),
              title: const Text('[필수] 개인정보 수집·이용에 동의해요', style: TextStyle(fontSize: 14)),
              secondary: TextButton(onPressed: () => push(context, const PrivacyScreen()), child: const Text('보기')),
              controlAffinity: ListTileControlAffinity.leading,
            ),
          ]),
        ),
        const SizedBox(height: 16),
        if (error != null) Padding(padding: const EdgeInsets.only(bottom: 12), child: ErrorBox(error!)),
        Btn('가입하기', key: const Key('signup-submit'), loading: busy, onPressed: ready ? submit : null),
      ]),
    );
  }
}

/// 로그인이 필요한 동작 앞에서 — 로그인 화면을 띄우고, 로그인했으면 true
Future<bool> ensureLoggedIn(BuildContext context) async {
  if (context.read<Session>().user != null) return true;
  final ok = await push<bool>(context, const LoginScreen());
  return ok == true;
}
