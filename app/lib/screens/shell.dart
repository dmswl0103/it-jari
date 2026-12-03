// 아래 탭 — 역할에 따라 칸이 달라요 (웹 TabBar 와 같음)
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/session.dart';
import '../ui/theme.dart';
import 'admin.dart';
import 'auth.dart';
import 'chats.dart';
import 'home.dart';
import 'my.dart';
import 'owner.dart';
import 'shops.dart';

class Shell extends StatefulWidget {
  const Shell({super.key});
  @override
  State<Shell> createState() => _ShellState();
}

class _Tab {
  final String label;
  final IconData icon;
  final Widget page;
  final int badge;
  const _Tab(this.label, this.icon, this.page, [this.badge = 0]);
}

class _ShellState extends State<Shell> {
  int index = 0;
  String? lastRole = '';

  void go(int i) => setState(() => index = i);

  @override
  Widget build(BuildContext context) {
    final s = context.watch<Session>();
    if (!s.ready) return const Scaffold(body: Center(child: CircularProgressIndicator(color: C.brand)));

    final role = s.user?.role;
    if (role != lastRole) {
      lastRole = role;
      index = 0; // 로그인·로그아웃하면 홈으로
    }

    final tabs = <_Tab>[_Tab('홈', Icons.home_outlined, HomeScreen(onTab: go))];
    if (s.user == null) {
      tabs.addAll([const _Tab('가게 찾기', Icons.search, ShopsScreen()), const _Tab('로그인', Icons.person_outline, LoginScreen(embedded: true))]);
    } else {
      tabs.add(s.isOwner ? const _Tab('내 가게', Icons.storefront_outlined, OwnerListingsScreen()) : const _Tab('가게 찾기', Icons.search, ShopsScreen()));
      tabs.add(s.isAdmin ? const _Tab('관리', Icons.verified_user_outlined, AdminScreen()) : _Tab('대화', Icons.chat_bubble_outline, const ChatsScreen(), s.unread));
      tabs.add(const _Tab('내 정보', Icons.person_outline, MyScreen()));
    }
    if (index >= tabs.length) index = 0;

    return Scaffold(
      body: IndexedStack(index: index, children: [for (final t in tabs) t.page]),
      bottomNavigationBar: NavigationBar(
        selectedIndex: index,
        onDestinationSelected: go,
        height: 64,
        destinations: [
          for (final t in tabs)
            NavigationDestination(
              icon: Badge(isLabelVisible: t.badge > 0, label: Text('${t.badge > 99 ? '99+' : t.badge}'), backgroundColor: C.accent, child: Icon(t.icon)),
              label: t.label,
            ),
        ],
      ),
    );
  }
}
