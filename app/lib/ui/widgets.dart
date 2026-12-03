// 공통 위젯: 버튼, 선택지 묶음, 확인 표시, 구역 카드, 입력 칸, 불러오기/오류/빈 화면
import 'package:flutter/material.dart';

import '../core/domain.dart';
import 'theme.dart';

enum BtnKind { primary, outline, dark, ghost, danger }

class Btn extends StatelessWidget {
  final String label;
  final VoidCallback? onPressed;
  final BtnKind kind;
  final bool loading;
  final bool small;
  final IconData? icon;
  const Btn(this.label, {super.key, this.onPressed, this.kind = BtnKind.primary, this.loading = false, this.small = false, this.icon});

  @override
  Widget build(BuildContext context) {
    final (bg, fg, border) = switch (kind) {
      BtnKind.primary => (C.accent, Colors.white, null),
      BtnKind.dark => (C.brand, Colors.white, null),
      BtnKind.outline => (Colors.white, C.brand, C.brand),
      BtnKind.ghost => (Colors.transparent, C.brand, null),
      BtnKind.danger => (Colors.white, C.danger, C.danger),
    };
    final h = small ? 44.0 : 56.0;
    final child = loading
        ? SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2.4, color: fg))
        : Row(mainAxisSize: MainAxisSize.min, children: [
            if (icon != null) ...[Icon(icon, size: 18), const SizedBox(width: 6)],
            Flexible(child: Text(label, textAlign: TextAlign.center, style: TextStyle(fontSize: small ? 15 : 17, fontWeight: FontWeight.w700))),
          ]);
    return SizedBox(
      width: double.infinity,
      height: h,
      child: TextButton(
        onPressed: loading ? null : onPressed,
        style: TextButton.styleFrom(
          backgroundColor: bg,
          foregroundColor: fg,
          disabledBackgroundColor: bg == Colors.transparent ? bg : bg.withValues(alpha: 0.4),
          disabledForegroundColor: fg.withValues(alpha: 0.7),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(small ? 12 : 16), side: border == null ? BorderSide.none : BorderSide(color: border, width: 2)),
        ),
        child: child,
      ),
    );
  }
}

class Choice<T> {
  final T value;
  final String label;
  final String? hint;
  const Choice(this.value, this.label, [this.hint]);
}

/// 눌러서 고르는 선택지. selected 에 하나 또는 여러 개.
class ChoiceGroup<T> extends StatelessWidget {
  final List<Choice<T>> options;
  final bool Function(T) isOn;
  final ValueChanged<T> onTap;
  final int columns;
  const ChoiceGroup({super.key, required this.options, required this.isOn, required this.onTap, this.columns = 2});

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(builder: (context, c) {
      final w = (c.maxWidth - (columns - 1) * 8) / columns;
      return Wrap(
        spacing: 8,
        runSpacing: 8,
        children: [
          for (final o in options)
            SizedBox(
              width: w,
              child: Semantics(
                button: true,
                selected: isOn(o.value),
                child: InkWell(
                  borderRadius: BorderRadius.circular(16),
                  onTap: () => onTap(o.value),
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 120),
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                    decoration: BoxDecoration(
                      color: isOn(o.value) ? C.brand : Colors.white,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: isOn(o.value) ? C.brand : C.line, width: 2),
                    ),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(o.label, style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: isOn(o.value) ? Colors.white : C.ink)),
                      if (o.hint != null)
                        Padding(
                          padding: const EdgeInsets.only(top: 2),
                          child: Text(o.hint!, style: TextStyle(fontSize: 13, color: isOn(o.value) ? Colors.white70 : C.sub)),
                        ),
                    ]),
                  ),
                ),
              ),
            ),
        ],
      );
    });
  }
}

class StatusMark extends StatelessWidget {
  final String status;
  const StatusMark(this.status, {super.key});
  @override
  Widget build(BuildContext context) {
    final (bg, fg, icon) = switch (status) {
      'verified' => (C.brand.withValues(alpha: 0.08), C.brand, Icons.check_circle),
      'stated' => (const Color(0xFFEEF2FB), const Color(0xFF34508A), Icons.chat_bubble),
      _ => (const Color(0xFFF3F1EC), const Color(0xFF6D6553), Icons.help),
    };
    return Tooltip(
      message: statusDesc[status] ?? '',
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
        decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(99)),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          Icon(icon, size: 12, color: fg),
          const SizedBox(width: 4),
          Text(statusLabel[status] ?? '', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: fg)),
        ]),
      ),
    );
  }
}

class Pill extends StatelessWidget {
  final String text;
  final Color bg;
  final Color fg;
  final bool outline;
  const Pill(this.text, {super.key, this.bg = C.mist, this.fg = C.sub, this.outline = false});
  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
        decoration: BoxDecoration(
          color: outline ? Colors.transparent : bg,
          borderRadius: BorderRadius.circular(99),
          border: outline ? Border.all(color: fg) : null,
        ),
        child: Text(text, style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: fg)),
      );
}

class ModeBadges extends StatelessWidget {
  final List<String> modes;
  final bool onDark;
  const ModeBadges(this.modes, {super.key, this.onDark = false});
  @override
  Widget build(BuildContext context) => Wrap(spacing: 6, runSpacing: 6, children: [
        for (final m in modes)
          Pill('${modeLabel[m]} 잇기', bg: onDark ? Colors.white.withValues(alpha: 0.12) : C.brand.withValues(alpha: 0.08), fg: onDark ? Colors.white : C.brand),
      ]);
}

class SectionCard extends StatelessWidget {
  final String title;
  final Widget? extra;
  final List<Widget> children;
  const SectionCard({super.key, required this.title, this.extra, required this.children});
  @override
  Widget build(BuildContext context) => Container(
        width: double.infinity,
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(24)),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Wrap(spacing: 8, runSpacing: 6, crossAxisAlignment: WrapCrossAlignment.center, children: [
            Text(title, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: C.brand)),
            ?extra,
          ]),
          const SizedBox(height: 14),
          ...children,
        ]),
      );
}

class Labeled extends StatelessWidget {
  final String label;
  final String? hint;
  final String? error;
  final Widget child;
  const Labeled(this.label, {super.key, this.hint, this.error, required this.child});
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 20),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text.rich(TextSpan(children: [
            TextSpan(text: label, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: C.brand)),
            if (hint != null) TextSpan(text: '  $hint', style: const TextStyle(fontSize: 12, color: C.sub)),
          ])),
          const SizedBox(height: 8),
          child,
          if (error != null) Padding(padding: const EdgeInsets.only(top: 6), child: Text(error!, style: const TextStyle(fontSize: 13, color: C.danger))),
        ]),
      );
}

class ErrorBox extends StatelessWidget {
  final String message;
  final VoidCallback? onRetry;
  const ErrorBox(this.message, {super.key, this.onRetry});
  @override
  Widget build(BuildContext context) => Container(
        width: double.infinity,
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        decoration: BoxDecoration(color: C.dangerSoft, borderRadius: BorderRadius.circular(16)),
        child: Row(children: [
          Expanded(child: Text(message, style: const TextStyle(color: Color(0xFFB42318), fontSize: 14))),
          if (onRetry != null) TextButton(onPressed: onRetry, child: const Text('다시 시도')),
        ]),
      );
}

class Loading extends StatelessWidget {
  const Loading({super.key});
  @override
  Widget build(BuildContext context) =>
      const Padding(padding: EdgeInsets.symmetric(vertical: 60), child: Center(child: CircularProgressIndicator(color: C.brand)));
}

class EmptyView extends StatelessWidget {
  final String title;
  final String? body;
  final Widget? action;
  const EmptyView(this.title, {super.key, this.body, this.action});
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 48, horizontal: 16),
        child: Column(children: [
          Text(title, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700, color: C.brand), textAlign: TextAlign.center),
          if (body != null) Padding(padding: const EdgeInsets.only(top: 8), child: Text(body!, style: const TextStyle(color: C.sub, height: 1.5), textAlign: TextAlign.center)),
          if (action != null) Padding(padding: const EdgeInsets.only(top: 20), child: action),
        ]),
      );
}

/// 아래에 붙는 버튼 영역
class BottomBar extends StatelessWidget {
  final List<Widget> children;
  const BottomBar({super.key, required this.children});
  @override
  Widget build(BuildContext context) => Container(
        decoration: const BoxDecoration(color: Colors.white, border: Border(top: BorderSide(color: C.line))),
        padding: EdgeInsets.fromLTRB(20, 12, 20, 12 + MediaQuery.of(context).padding.bottom),
        child: Column(mainAxisSize: MainAxisSize.min, children: children),
      );
}

void snack(BuildContext context, String msg) =>
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg), behavior: SnackBarBehavior.floating));

Future<T?> push<T>(BuildContext context, Widget page) => Navigator.of(context).push<T>(MaterialPageRoute(builder: (_) => page));

String dateLabel(String? iso) {
  if (iso == null) return '';
  final d = DateTime.parse(iso).toLocal();
  final now = DateTime.now();
  if (d.year == now.year && d.month == now.month && d.day == now.day) return timeLabel(d);
  return '${d.month}.${d.day}';
}

String timeLabel(DateTime d) {
  final h = d.hour;
  final ampm = h < 12 ? '오전' : '오후';
  final h12 = h % 12 == 0 ? 12 : h % 12;
  return '$ampm $h12:${d.minute.toString().padLeft(2, '0')}';
}
