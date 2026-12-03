import 'package:flutter/material.dart';

// 발표 자료·웹과 같은 색
class C {
  static const brand = Color(0xFF123D2C); // 짙은 초록
  static const brandDark = Color(0xFF0B2A1E);
  static const accent = Color(0xFFF36A3D); // 주황 — "누를 것"과 차별점에만
  static const accentSoft = Color(0xFFFDEBE4);
  static const ink = Color(0xFF3D5247);
  static const sub = Color(0xFF6B7C73);
  static const mist = Color(0xFFF1F5F2);
  static const line = Color(0xFFDFE7E2);
  static const danger = Color(0xFFD92D20);
  static const dangerSoft = Color(0xFFFDECEC);
}

ThemeData buildTheme() {
  final base = ThemeData(
    useMaterial3: true,
    colorScheme: ColorScheme.fromSeed(seedColor: C.brand, primary: C.brand, secondary: C.accent, surface: Colors.white),
    scaffoldBackgroundColor: Colors.white,
  );
  return base.copyWith(
    textTheme: base.textTheme.apply(bodyColor: C.ink, displayColor: C.brand),
    appBarTheme: const AppBarTheme(
      backgroundColor: Colors.white,
      foregroundColor: C.brand,
      elevation: 0,
      scrolledUnderElevation: 0.5,
      centerTitle: false,
      titleTextStyle: TextStyle(color: C.brand, fontSize: 17, fontWeight: FontWeight.w700),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: Colors.white,
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
      enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(16), borderSide: const BorderSide(color: C.line, width: 2)),
      focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(16), borderSide: const BorderSide(color: C.brand, width: 2)),
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(16)),
      hintStyle: TextStyle(color: C.sub.withValues(alpha: 0.6)),
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: Colors.white,
      indicatorColor: C.mist,
      labelTextStyle: WidgetStateProperty.resolveWith(
        (s) => TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: s.contains(WidgetState.selected) ? C.brand : C.sub),
      ),
    ),
  );
}
