import 'package:flutter/material.dart' hide Text;
import 'package:scorenow_mobile/core/app_text.dart';
import 'package:scorenow_mobile/core/theme.dart';
import 'package:scorenow_mobile/features/home/home_screen.dart'
    show formatReportDate;
import 'package:scorenow_mobile/models/report.dart';

typedef ScoreChange = ({int delta, String since});

// Change between the two latest real scores for a bureau; null when there is no earlier score.
ScoreChange? scoreChangeFor(List<HistoryEntry> history, BureauId bureau) {
  final entries = history.where((h) => h.bureau == bureau).toList()
    ..sort((a, b) => b.date.compareTo(a.date));
  if (entries.length < 2) return null;
  return (
    delta: entries[0].score - entries[1].score,
    since: formatReportDate(entries[1].date),
  );
}

class ScoreChangeChip extends StatelessWidget {
  const ScoreChangeChip({super.key, required this.change, this.dark = false});

  final ScoreChange change;
  final bool dark;

  @override
  Widget build(BuildContext context) {
    final delta = change.delta;
    final up = delta > 0;
    final color = delta == 0
        ? (dark ? Colors.white : AppColors.muted)
        : up
        ? (dark ? AppColors.mint : AppColors.green)
        : (dark ? const Color(0xFFFFB4B4) : AppColors.red);
    final text = delta == 0
        ? 'No change since ${change.since}'
        : '${delta.abs()} points ${up ? 'up' : 'down'} since ${change.since}';
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: dark ? const Color(0x1FFFFFFF) : color.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(AppRadius.pill),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(
            delta == 0
                ? Icons.trending_flat_rounded
                : up
                ? Icons.trending_up_rounded
                : Icons.trending_down_rounded,
            size: 16,
            color: color,
          ),
          const SizedBox(width: 5),
          Text(
            text,
            style: TextStyle(
              color: color,
              fontSize: 12,
              fontWeight: FontWeight.w800,
            ),
          ),
        ],
      ),
    );
  }
}

// Small line chart of real past scores (oldest to newest) for one bureau.
class ScoreHistoryChart extends StatelessWidget {
  const ScoreHistoryChart({super.key, required this.entries});

  final List<HistoryEntry> entries;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.fromLTRB(14, 18, 14, 12),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(AppRadius.lg),
        border: Border.all(color: AppColors.cardBorder),
        boxShadow: AppShadow.card,
      ),
      child: Column(
        children: [
          SizedBox(
            height: 130,
            width: double.infinity,
            child: CustomPaint(painter: _HistoryPainter(entries)),
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              for (final entry in entries)
                Expanded(
                  child: Text(
                    formatReportDate(entry.date),
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                      color: AppColors.muted,
                      fontSize: 10.5,
                    ),
                  ),
                ),
            ],
          ),
        ],
      ),
    );
  }
}

class _HistoryPainter extends CustomPainter {
  _HistoryPainter(this.entries);

  final List<HistoryEntry> entries;

  @override
  void paint(Canvas canvas, Size size) {
    if (entries.isEmpty) return;
    final scores = entries.map((e) => e.score).toList();
    final lo = (scores.reduce((a, b) => a < b ? a : b) - 30).clamp(300, 900);
    final hi = (scores.reduce((a, b) => a > b ? a : b) + 30).clamp(300, 900);
    final span = (hi - lo) == 0 ? 1 : hi - lo;
    final slot = size.width / entries.length;
    const top = 22.0;
    final bottom = size.height - 6;
    Offset point(int i) => Offset(
      slot * i + slot / 2,
      bottom - (scores[i] - lo) / span * (bottom - top),
    );

    final grid = Paint()
      ..color = AppColors.line
      ..strokeWidth = 1;
    for (var g = 0; g < 3; g++) {
      final y = top + (bottom - top) * g / 2;
      canvas.drawLine(Offset(0, y), Offset(size.width, y), grid);
    }

    final path = Path()..moveTo(point(0).dx, point(0).dy);
    for (var i = 1; i < entries.length; i++) {
      path.lineTo(point(i).dx, point(i).dy);
    }
    final fill = Path.from(path)
      ..lineTo(point(entries.length - 1).dx, bottom)
      ..lineTo(point(0).dx, bottom)
      ..close();
    canvas.drawPath(
      fill,
      Paint()
        ..shader = LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [
            AppColors.blueBright.withValues(alpha: 0.18),
            AppColors.blueBright.withValues(alpha: 0),
          ],
        ).createShader(Offset.zero & size),
    );
    canvas.drawPath(
      path,
      Paint()
        ..color = AppColors.blue
        ..strokeWidth = 2.5
        ..style = PaintingStyle.stroke
        ..strokeJoin = StrokeJoin.round,
    );

    for (var i = 0; i < entries.length; i++) {
      final p = point(i);
      final color = scoreColor(scores[i]);
      canvas.drawCircle(p, 6, Paint()..color = Colors.white);
      canvas.drawCircle(p, 4.5, Paint()..color = color);
      final label = TextPainter(
        text: TextSpan(
          text: '${scores[i]}',
          style: TextStyle(
            color: i == entries.length - 1 ? AppColors.navy : AppColors.muted,
            fontSize: 12,
            fontWeight: FontWeight.w800,
          ),
        ),
        textDirection: TextDirection.ltr,
      )..layout();
      label.paint(canvas, p - Offset(label.width / 2, 22));
    }
  }

  @override
  bool shouldRepaint(_HistoryPainter old) => old.entries != entries;
}
