import 'package:flutter/material.dart';

// Palette mirrors the website's CSS variables (frontend/src/index.css :root).
abstract final class AppColors {
  static const navy = Color(0xFF081446);
  // Brand blues follow the owner's brand colour from the superadmin Mobile app editor.
  static Color get blue => AppDesign.brand;
  static Color get blueDark => AppDesign.brandDefault
      ? const Color(0xFF062A6E)
      : shadeColor(AppDesign.brand, -0.07);
  static Color get blueBright => AppDesign.brandDefault
      ? const Color(0xFF1D5FD1)
      : shadeColor(AppDesign.brand, 0.16);
  static Color get buttonBlue => blue;
  static Color get buttonBlueDark => blueDark;
  static const sky = Color(0xFFEAF6FF);
  static const muted = Color(0xFF68728C);
  static const line = Color(0xFFDCE8F5);
  static const gold = Color(0xFFF4B523);
  static const green = Color(0xFF14BC78);
  // Mint used for ticks on dark blue panels, as on the web assessment section.
  static const mint = Color(0xFF75E6B3);
  static const red = Color(0xFFE5484D);
  static const violet = Color(0xFF7859E8);
  static const bg = Color(0xFFF6FBFF);
  static const card = Color(0xFFFFFFFF);
  static const placeholder = Color(0xFF9AA5BD);
  static const cardBorder = Color(0xFFDCE8F5);
  static const fieldFill = Color(0xFFF8FBFF);
  static const errorFill = Color(0xFFFDECEC);
  static const scorePoor = Color(0xFFE3262B);
  static const scoreAverage = Color(0xFFF08C1C);
  static const scoreGood = Color(0xFFB2B21E);
  static const scoreExcellent = Color(0xFF2E9B3A);
}

abstract final class AppRadius {
  static double get sm => 10.0 * AppDesign.radiusScale;
  static double get md => 16.0 * AppDesign.radiusScale;
  static double get lg => 24.0 * AppDesign.radiusScale;
  static const pill = 999.0;
}

// Design settings the owner can change from the superadmin Mobile app editor.
// Defaults are the app's original look.
abstract final class AppDesign {
  static const fonts = [
    'Sora',
    'Manrope',
    'Poppins',
    'Inter',
    'Roboto',
    'Montserrat',
    'Nunito',
    'Lato',
  ];
  static const _defaultBrand = Color(0xFF08358A);

  static String headingFont = 'Sora';
  static String bodyFont = 'Manrope';
  static double textScale = 1;
  static double radiusScale = 1;
  static Color brand = _defaultBrand;
  static Color? _scoreCard;
  static Color? _banner;

  static bool get brandDefault => brand == _defaultBrand;
  static List<Color> get scoreCardGradient => _scoreCard == null
      ? [AppColors.blue, AppColors.blueBright]
      : [_scoreCard!, shadeColor(_scoreCard!, 0.16)];
  static List<Color> get bannerGradient => _banner == null
      ? [AppColors.blue, AppColors.blueBright]
      : [_banner!, shadeColor(_banner!, 0.16)];

  // Applies the `theme` part of the mobile config; returns true when anything changed.
  static bool apply(Map<String, dynamic> theme) {
    final before = _signature;
    String font(Object? value, String fallback) =>
        value is String && fonts.contains(value) ? value : fallback;
    headingFont = font(theme['headingFont'], 'Sora');
    bodyFont = font(theme['bodyFont'], 'Manrope');
    textScale = switch (theme['textSize']) {
      'small' => 0.92,
      'large' => 1.1,
      _ => 1.0,
    };
    radiusScale = switch (theme['corners']) {
      'sharp' => 0.35,
      'extra' => 1.5,
      _ => 1.0,
    };
    brand = parseHexColor(theme['brandColor']) ?? _defaultBrand;
    _scoreCard = parseHexColor(theme['scoreCardColor']);
    _banner = parseHexColor(theme['bannerColor']);
    return before != _signature;
  }

  static String get _signature =>
      '$headingFont|$bodyFont|$textScale|$radiusScale|${brand.toARGB32()}|'
      '${_scoreCard?.toARGB32()}|${_banner?.toARGB32()}';
}

Color? parseHexColor(Object? value) {
  if (value is! String) return null;
  final match = RegExp(r'^#([0-9a-fA-F]{6})$').firstMatch(value.trim());
  if (match == null) return null;
  return Color(0xFF000000 | int.parse(match.group(1)!, radix: 16));
}

// Lightens (amount > 0) or darkens (amount < 0) a colour.
Color shadeColor(Color color, double amount) {
  final hsl = HSLColor.fromColor(color);
  return hsl.withLightness((hsl.lightness + amount).clamp(0.0, 1.0)).toColor();
}

abstract final class AppShadow {
  static const _color = Color(0xFF17315F);

  static final List<BoxShadow> card = [
    BoxShadow(
      color: _color.withValues(alpha: 0.06),
      blurRadius: 18,
      offset: const Offset(0, 5),
    ),
  ];
}

// Bands match the gauge: Poor 300-549, Average 550-649, Good 650-749, Excellent 750-900.
String scoreBandLabel(int score) {
  if (score < 550) return 'Poor';
  if (score < 650) return 'Average';
  if (score < 750) return 'Good';
  return 'Excellent';
}

Color scoreColor(int? score) {
  if (score == null || score == 0) return AppColors.muted;
  if (score < 550) return AppColors.scorePoor;
  if (score < 650) return AppColors.scoreAverage;
  if (score < 750) return AppColors.scoreGood;
  return AppColors.scoreExcellent;
}

ThemeData buildAppTheme() {
  final base = ThemeData(
    useMaterial3: true,
    colorScheme: ColorScheme.fromSeed(
      seedColor: AppColors.blue,
      primary: AppColors.blue,
      surface: AppColors.bg,
    ),
    scaffoldBackgroundColor: AppColors.bg,
    fontFamily: AppDesign.bodyFont,
    appBarTheme: const AppBarTheme(
      backgroundColor: Colors.white,
      foregroundColor: AppColors.navy,
      elevation: 0,
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: _webButtonStyle(filled: true),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: _webButtonStyle(filled: false),
    ),
  );
  final text = base.textTheme;
  TextStyle? heading(TextStyle? style) =>
      style?.copyWith(fontFamily: AppDesign.headingFont);
  return base.copyWith(
    textTheme: text.copyWith(
      displayLarge: heading(text.displayLarge),
      displayMedium: heading(text.displayMedium),
      displaySmall: heading(text.displaySmall),
      headlineLarge: heading(text.headlineLarge),
      headlineMedium: heading(text.headlineMedium),
      headlineSmall: heading(text.headlineSmall),
      titleLarge: heading(text.titleLarge),
    ),
  );
}

// Mirrors the web `.button`, `.button-primary` and `.button-outline` rules.
ButtonStyle _webButtonStyle({required bool filled}) {
  return ButtonStyle(
    minimumSize: const WidgetStatePropertyAll(Size(0, 48)),
    padding: const WidgetStatePropertyAll(EdgeInsets.symmetric(horizontal: 24)),
    shape: WidgetStatePropertyAll(
      RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(7 * AppDesign.radiusScale),
      ),
    ),
    textStyle: const WidgetStatePropertyAll(
      TextStyle(fontSize: 14, fontWeight: FontWeight.w800),
    ),
    elevation: const WidgetStatePropertyAll(0),
    backgroundColor: WidgetStatePropertyAll(
      filled ? AppColors.buttonBlue : Colors.white,
    ),
    foregroundColor: WidgetStatePropertyAll(
      filled ? Colors.white : AppColors.buttonBlueDark,
    ),
    side: filled
        ? null
        : WidgetStatePropertyAll(
            BorderSide(color: AppColors.buttonBlueDark),
          ),
  );
}
