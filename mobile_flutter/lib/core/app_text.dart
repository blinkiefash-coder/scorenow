import 'package:flutter/material.dart' as f;
import 'package:flutter/material.dart' hide Text;

// Owner text overrides published from Superadmin > Mobile app (same idea as the
// website's visual editor): any text shown in the app can be replaced or hidden.
// Every file in lib/ imports Flutter with `hide Text` and uses the Text below.
abstract final class AppEdit {
  static Map<String, String> texts = const {};
  static Set<String> hidden = const {};

  // Only the superadmin preview turns this on: taps select a text or section
  // instead of using the app, and are reported through [onSelect].
  static bool editMode = false;
  static void Function(Map<String, String> target)? onSelect;

  // Returns whether anything changed.
  static bool apply(Object? rawTexts, Object? rawHidden) {
    final nextTexts = <String, String>{
      if (rawTexts is Map)
        for (final entry in rawTexts.entries)
          if (entry.key is String && entry.value is String)
            entry.key as String: entry.value as String,
    };
    final nextHidden = <String>{
      if (rawHidden is Map)
        for (final entry in rawHidden.entries)
          if (entry.key is String && entry.value == true) entry.key as String,
    };
    final changed =
        nextTexts.length != texts.length ||
        nextHidden.length != hidden.length ||
        nextTexts.entries.any((e) => texts[e.key] != e.value) ||
        !nextHidden.every(hidden.contains);
    texts = nextTexts;
    hidden = nextHidden;
    return changed;
  }

  static Widget section(String id, String label, Widget child) {
    if (!editMode) return child;
    return Stack(
      children: [
        child,
        Positioned(
          top: 0,
          right: 12,
          child: GestureDetector(
            onTap: () => onSelect?.call({'kind': 'section', 'id': id}),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              decoration: BoxDecoration(
                color: const Color(0xFF1747D6),
                borderRadius: BorderRadius.circular(20),
              ),
              child: f.Text(
                '✎ $label',
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 10,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class Text extends f.Text {
  const Text(
    super.data, {
    super.key,
    super.style,
    super.strutStyle,
    super.textAlign,
    super.textDirection,
    super.locale,
    super.softWrap,
    super.overflow,
    super.textScaler,
    super.maxLines,
    super.semanticsLabel,
    super.semanticsIdentifier,
    super.textWidthBasis,
    super.textHeightBehavior,
    super.selectionColor,
  });

  const Text.rich(
    super.textSpan, {
    super.key,
    super.style,
    super.strutStyle,
    super.textAlign,
    super.textDirection,
    super.locale,
    super.softWrap,
    super.overflow,
    super.textScaler,
    super.maxLines,
    super.semanticsLabel,
    super.semanticsIdentifier,
    super.textWidthBasis,
    super.textHeightBehavior,
    super.selectionColor,
  }) : super.rich();

  @override
  Widget build(BuildContext context) {
    final original = data;
    if (original == null || original.trim().isEmpty) {
      return super.build(context);
    }
    final isHidden = AppEdit.hidden.contains(original);
    if (isHidden && !AppEdit.editMode) return const SizedBox.shrink();
    final replacement = AppEdit.texts[original];
    var shown = replacement == null
        ? super.build(context)
        : f.Text(
            replacement,
            style: style,
            strutStyle: strutStyle,
            textAlign: textAlign,
            textDirection: textDirection,
            locale: locale,
            softWrap: softWrap,
            overflow: overflow,
            textScaler: textScaler,
            maxLines: maxLines,
            semanticsLabel: semanticsLabel,
            textWidthBasis: textWidthBasis,
            textHeightBehavior: textHeightBehavior,
            selectionColor: selectionColor,
          ).build(context);
    if (!AppEdit.editMode) return shown;
    if (isHidden) shown = Opacity(opacity: 0.3, child: shown);
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: () => AppEdit.onSelect?.call({'kind': 'text', 'text': original}),
      child: DecoratedBox(
        position: DecorationPosition.foreground,
        decoration: BoxDecoration(
          border: Border.all(
            color: const Color(0x661747D6),
            strokeAlign: BorderSide.strokeAlignOutside,
          ),
        ),
        child: shown,
      ),
    );
  }
}
