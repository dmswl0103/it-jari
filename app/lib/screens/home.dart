import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';

import '../core/domain.dart';
import '../core/session.dart';
import '../ui/theme.dart';
import '../ui/widgets.dart';
import 'auth.dart';
import 'legal.dart';
import 'match.dart';
import 'owner.dart';

class HomeScreen extends StatelessWidget {
  final ValueChanged<int> onTab;
  const HomeScreen({super.key, required this.onTab});

  @override
  Widget build(BuildContext context) {
    final s = context.watch<Session>();
    final u = s.user;
    // 위쪽이 짙은 초록이라 상태바 글자를 흰색으로
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.light,
      child: Scaffold(
        body: ListView(
          padding: EdgeInsets.zero,
          children: [
            Container(
              color: C.brand,
              padding: EdgeInsets.fromLTRB(
                24,
                MediaQuery.of(context).padding.top + 48,
                24,
                44,
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    '강화 가게 잇기',
                    style: TextStyle(
                      color: Colors.white60,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const SizedBox(height: 8),
                  // 서비스 이름 "잇-자리" — 가운데 줄표(이어 주는 선)만 주황
                  const Text.rich(
                    TextSpan(
                      children: [
                        TextSpan(text: '잇'),
                        TextSpan(
                          text: '-',
                          style: TextStyle(color: C.accent),
                        ),
                        TextSpan(text: '자리'),
                      ],
                    ),
                    style: TextStyle(
                      color: Colors.white,
                      fontSize: 44,
                      fontWeight: FontWeight.w800,
                      height: 1,
                    ),
                  ),
                  const SizedBox(height: 18),
                  const Text(
                    '은퇴하는 가게의 자리와 단골을\n이어받아 시작하세요.',
                    style: TextStyle(
                      color: Colors.white,
                      fontSize: 19,
                      height: 1.5,
                    ),
                  ),
                  if (u != null)
                    Padding(
                      padding: const EdgeInsets.only(top: 20),
                      child: Pill(
                        '${u.name} 님 · ${roleLabel[u.role]}',
                        bg: Colors.white.withValues(alpha: 0.1),
                        fg: Colors.white,
                      ),
                    ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 28, 20, 20),
              child: Column(
                children: [
                  if (u == null) ...[
                    Btn('가게를 이어받고 싶어요', onPressed: () => onTab(1)),
                    const SizedBox(height: 12),
                    Btn(
                      '가게를 넘기고 싶어요',
                      kind: BtnKind.outline,
                      onPressed: () =>
                          push(context, const SignupScreen(role: 'owner')),
                    ),
                    TextButton(
                      onPressed: () => onTab(2),
                      child: const Text(
                        '이미 회원이에요? 로그인',
                        style: TextStyle(
                          color: C.brand,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ],
                  if (s.isSeeker) ...[
                    Btn('맞는 가게 보기', onPressed: () => onTab(1)),
                    const SizedBox(height: 12),
                    Btn(
                      '내 조건 바꾸기',
                      kind: BtnKind.outline,
                      onPressed: () => push(context, const MatchScreen()),
                    ),
                  ],
                  if (s.isOwner) ...[
                    Btn(
                      '가게 올리기',
                      onPressed: () => push(context, const ListingFormScreen()),
                    ),
                    const SizedBox(height: 12),
                    Btn(
                      '내 가게 관리',
                      kind: BtnKind.outline,
                      onPressed: () => onTab(1),
                    ),
                  ],
                  if (s.isAdmin)
                    Btn(
                      '관리자 화면',
                      kind: BtnKind.dark,
                      onPressed: () => onTab(2),
                    ),
                  const SizedBox(height: 28),
                  for (final (n, text, accent) in const [
                    ('1', '확인된 가게만 올라와요', false),
                    ('2', '2주 동안 같이 일해 보고 정해요', true),
                    ('3', '계약 뒤 6개월까지 도와드려요', true),
                  ])
                    Container(
                      margin: const EdgeInsets.only(bottom: 10),
                      padding: const EdgeInsets.symmetric(
                        horizontal: 16,
                        vertical: 14,
                      ),
                      decoration: BoxDecoration(
                        color: C.mist,
                        borderRadius: BorderRadius.circular(16),
                      ),
                      child: Row(
                        children: [
                          CircleAvatar(
                            radius: 14,
                            backgroundColor: accent ? C.accent : C.brand,
                            child: Text(
                              n,
                              style: const TextStyle(
                                color: Colors.white,
                                fontWeight: FontWeight.w700,
                                fontSize: 13,
                              ),
                            ),
                          ),
                          const SizedBox(width: 12),
                          Text(
                            text,
                            style: const TextStyle(
                              fontSize: 15,
                              fontWeight: FontWeight.w500,
                            ),
                          ),
                        ],
                      ),
                    ),
                  const SizedBox(height: 16),
                  const LegalLinks(),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
