import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:scorenow_mobile/core/theme.dart';
import 'package:scorenow_mobile/features/dashboard/completed_reports.dart';
import 'package:scorenow_mobile/features/dashboard/dashboard_scope.dart';
import 'package:scorenow_mobile/features/home/home_explore.dart';
import 'package:scorenow_mobile/features/home/home_more.dart';
import 'package:scorenow_mobile/features/home/home_screen.dart'
    show formatReportDate;
import 'package:scorenow_mobile/features/home/home_tabs.dart';
import 'package:scorenow_mobile/features/home/score_predictor.dart';
import 'package:scorenow_mobile/models/report.dart';
import 'package:scorenow_mobile/widgets/app_button.dart';
import 'package:scorenow_mobile/widgets/app_scaffold.dart';
import 'package:scorenow_mobile/widgets/brand_spinner.dart';
import 'package:scorenow_mobile/widgets/feedback_widgets.dart';
import 'package:scorenow_mobile/widgets/score_gauge.dart';
import 'package:scorenow_mobile/widgets/underline_tabs.dart';

const _bureauShort = {
  BureauId.cibil: 'CIBIL',
  BureauId.experian: 'Experian',
  BureauId.equifax: 'Equifax',
  BureauId.crif: 'CRIF',
};

// Everything about the customer's score: gauge per bureau, history, factors and the report itself.
class CreditScoreScreen extends StatefulWidget {
  const CreditScoreScreen({super.key});

  @override
  State<CreditScoreScreen> createState() => _CreditScoreScreenState();
}

class _CreditScoreScreenState extends State<CreditScoreScreen> {
  BureauId? _selected;
  HomeTab _tab = HomeTab.overview;

  @override
  Widget build(BuildContext context) {
    final controller = DashboardScope.of(context);
    final state = controller.dashboard;
    final dashboard = state.data;
    if (state.loading && dashboard == null) {
      return const FullScreenLoader(label: 'Loading your credit score…');
    }
    final completed = completedReports(
      dashboard?.reports ?? const <BureauReport>[],
    );
    BureauReport? report;
    for (final r in completed) {
      if (r.bureau == _selected) report = r;
    }
    report ??= completed.isEmpty ? null : completed.first;
    final needsProfile = dashboard != null && dashboard.profile == null;

    return AppScreen(
      onRefresh: controller.dashboard.refresh,
      header: const ScreenHeader(
        title: 'Credit Score',
        subtitle: 'Your score and report across all 4 bureaus',
      ),
      children: [
        if (state.error.isNotEmpty)
          ErrorBanner(
            message: state.error,
            onRetry: controller.dashboard.reload,
          ),
        if (report == null)
          ..._empty(context, needsProfile)
        else ...[
          _scoreCard(context, report, completed),
          const SizedBox(height: 24),
          ..._history(dashboard?.history ?? const [], report.bureau),
          HomeSectionTitle(
            title: 'What affects your score',
            subtitle: 'From your ${report.bureau.displayName} report',
          ),
          CreditFactorStrip(report: report),
          const SizedBox(height: 24),
          const HomeSectionTitle(title: 'Where you stand'),
          ScoreRangeCard(score: report.creditScore),
          const SizedBox(height: 24),
          HomeSectionTitle(
            title: 'Your credit report',
            action: 'All reports',
            onAction: () => context.push('/reports'),
          ),
          UnderlineTabs<HomeTab>(
            options: homeTabOptions,
            selected: _tab,
            onChanged: (tab) => setState(() => _tab = tab),
          ),
          const SizedBox(height: 14),
          HomeTabContent(tab: _tab, best: report),
          const SizedBox(height: 20),
        ],
        const _BuildScorePrompt(),
      ],
    );
  }

  List<Widget> _empty(BuildContext context, bool needsProfile) {
    return [
      Container(
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(AppRadius.lg),
          border: Border.all(color: AppColors.cardBorder),
          boxShadow: AppShadow.card,
        ),
        child: Column(
          children: [
            const ScoreGauge(score: null, size: 220),
            const SizedBox(height: 8),
            const Text(
              'You haven’t checked your score yet',
              textAlign: TextAlign.center,
              style: TextStyle(
                color: AppColors.navy,
                fontSize: 17,
                fontWeight: FontWeight.w800,
              ),
            ),
            const SizedBox(height: 4),
            const Text(
              'Get your report from CIBIL, Experian, Equifax or CRIF to see your score, history and what affects it.',
              textAlign: TextAlign.center,
              style: TextStyle(color: AppColors.muted, fontSize: 13),
            ),
            const SizedBox(height: 16),
            AppButton(
              label: needsProfile ? 'Get my credit score' : 'Fetch my report',
              onPressed: () =>
                  context.push(needsProfile ? '/profile-setup' : '/reports'),
            ),
          ],
        ),
      ),
      const SizedBox(height: 24),
      const HomeSectionTitle(
        title: 'Know your score range',
        subtitle: 'What lenders see at each level',
      ),
      const ScoreRangeCard(),
      const SizedBox(height: 24),
    ];
  }

  Widget _scoreCard(
    BuildContext context,
    BureauReport report,
    List<BureauReport> completed,
  ) {
    final date = report.reportDate ?? report.requestedAt;
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 18, 16, 16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(AppRadius.lg),
        border: Border.all(color: AppColors.cardBorder),
        boxShadow: AppShadow.card,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Wrap(
            alignment: WrapAlignment.center,
            spacing: 8,
            runSpacing: 8,
            children: [
              for (final bureau in BureauId.values)
                _BureauChip(
                  label: _bureauShort[bureau]!,
                  selected: bureau == report.bureau,
                  enabled: completed.any((r) => r.bureau == bureau),
                  onTap: () => setState(() => _selected = bureau),
                ),
            ],
          ),
          const SizedBox(height: 12),
          Center(
            child: ScoreGauge(
              key: ValueKey(report.requestId),
              score: report.creditScore,
              band: report.scoreBand,
              size: 230,
            ),
          ),
          Text(
            '${report.bureau.displayName} • Updated ${formatReportDate(date)}',
            textAlign: TextAlign.center,
            style: const TextStyle(color: AppColors.muted, fontSize: 12.5),
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              Expanded(
                child: AppButton(
                  label: 'Full report',
                  onPressed: () => context.push('/report/${report.requestId}'),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: AppButton(
                  label: 'Simulate score',
                  variant: AppButtonVariant.outline,
                  onPressed: () => showScorePredictor(context, report),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  // Real past scores for the selected bureau, newest first, with the change from the previous one.
  List<Widget> _history(List<HistoryEntry> history, BureauId bureau) {
    final entries = history.where((h) => h.bureau == bureau).toList()
      ..sort((a, b) => b.date.compareTo(a.date));
    if (entries.length < 2) return const [];
    final shown = entries.take(6).toList();
    return [
      const HomeSectionTitle(title: 'Score history'),
      Container(
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(AppRadius.md),
          border: Border.all(color: AppColors.cardBorder),
        ),
        child: Column(
          children: [
            for (var i = 0; i < shown.length; i++)
              _HistoryRow(
                entry: shown[i],
                change: i + 1 < entries.length
                    ? shown[i].score - entries[i + 1].score
                    : null,
                last: i == shown.length - 1,
              ),
          ],
        ),
      ),
      const SizedBox(height: 24),
    ];
  }
}

class _HistoryRow extends StatelessWidget {
  const _HistoryRow({
    required this.entry,
    required this.change,
    required this.last,
  });

  final HistoryEntry entry;
  final int? change;
  final bool last;

  @override
  Widget build(BuildContext context) {
    final delta = change;
    final color = delta == null || delta == 0
        ? AppColors.muted
        : delta > 0
        ? AppColors.green
        : AppColors.red;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      decoration: BoxDecoration(
        border: last
            ? null
            : const Border(bottom: BorderSide(color: AppColors.line)),
      ),
      child: Row(
        children: [
          Expanded(
            child: Text(
              formatReportDate(entry.date),
              style: const TextStyle(color: AppColors.navy, fontSize: 13),
            ),
          ),
          if (delta != null && delta != 0)
            Text(
              '${delta > 0 ? '▲' : '▼'} ${delta.abs()}',
              style: TextStyle(
                color: color,
                fontSize: 12,
                fontWeight: FontWeight.w800,
              ),
            ),
          const SizedBox(width: 12),
          Text(
            '${entry.score}',
            style: TextStyle(
              fontFamily: 'Sora',
              color: scoreColor(entry.score),
              fontSize: 16,
              fontWeight: FontWeight.w800,
            ),
          ),
        ],
      ),
    );
  }
}

class _BureauChip extends StatelessWidget {
  const _BureauChip({
    required this.label,
    required this.selected,
    required this.enabled,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final bool enabled;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Opacity(
      opacity: enabled ? 1 : 0.45,
      child: InkWell(
        borderRadius: BorderRadius.circular(AppRadius.pill),
        onTap: enabled ? onTap : null,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 200),
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 7),
          decoration: BoxDecoration(
            color: selected ? AppColors.blue : AppColors.sky,
            borderRadius: BorderRadius.circular(AppRadius.pill),
          ),
          child: Text(
            label,
            style: TextStyle(
              color: selected ? Colors.white : AppColors.blue,
              fontSize: 12,
              fontWeight: FontWeight.w800,
            ),
          ),
        ),
      ),
    );
  }
}

class _BuildScorePrompt extends StatelessWidget {
  const _BuildScorePrompt();

  @override
  Widget build(BuildContext context) {
    return InkWell(
      borderRadius: BorderRadius.circular(AppRadius.lg),
      onTap: () => context.go('/build-score'),
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          gradient: const LinearGradient(
            colors: [AppColors.blue, AppColors.blueBright],
          ),
          borderRadius: BorderRadius.circular(AppRadius.lg),
        ),
        child: Row(
          children: [
            Image.asset(
              'assets/icons-3d/image-78da614c0f6c1161.png',
              width: 52,
              height: 52,
            ),
            const SizedBox(width: 12),
            const Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Want a better score?',
                    style: TextStyle(
                      color: Colors.white,
                      fontSize: 15,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  SizedBox(height: 2),
                  Text(
                    'Our credit expert will call you and build a plan with you.',
                    style: TextStyle(color: Color(0xFFD7EAFF), fontSize: 12),
                  ),
                ],
              ),
            ),
            const Icon(Icons.arrow_forward_rounded, color: Colors.white),
          ],
        ),
      ),
    );
  }
}
