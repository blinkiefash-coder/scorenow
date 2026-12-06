import 'package:flutter/material.dart';
import 'package:scorenow_mobile/features/notifications/notifications_screen.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:go_router/go_router.dart';
import 'package:scorenow_mobile/core/app_services.dart';
import 'package:scorenow_mobile/core/theme.dart';
import 'package:scorenow_mobile/features/dashboard/completed_reports.dart';
import 'package:scorenow_mobile/features/dashboard/dashboard_scope.dart';
import 'package:scorenow_mobile/features/home/complete_profile_banner.dart';
import 'package:scorenow_mobile/features/home/home_explore.dart';
import 'package:scorenow_mobile/features/home/home_hero.dart';
import 'package:scorenow_mobile/features/home/home_more.dart';
import 'package:scorenow_mobile/features/home/home_tabs.dart';
import 'package:scorenow_mobile/features/home/score_predictor.dart';
import 'package:scorenow_mobile/features/landing/assessment_api.dart';
import 'package:scorenow_mobile/models/report.dart';
import 'package:scorenow_mobile/widgets/animations.dart';
import 'package:scorenow_mobile/widgets/app_pill.dart';
import 'package:scorenow_mobile/widgets/brand_spinner.dart';
import 'package:scorenow_mobile/widgets/feedback_widgets.dart';
import 'package:scorenow_mobile/widgets/underline_tabs.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  BureauId? _selected;
  HomeTab _tab = HomeTab.overview;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback(
      (_) => _sendPendingAssessment(),
    );
  }

  Future<void> _sendPendingAssessment() async {
    if (!mounted) return;
    final services = AppScope.of(context);
    if (services.pendingAssessment == null) return;
    final messenger = ScaffoldMessenger.of(context);
    final message = await sendPendingAssessment(services);
    if (message.isNotEmpty && mounted) {
      messenger.showSnackBar(SnackBar(content: Text(message)));
    }
  }

  @override
  Widget build(BuildContext context) {
    final controller = DashboardScope.of(context);
    final state = controller.dashboard;
    final dashboard = state.data;
    if (state.loading && dashboard == null) {
      return const FullScreenLoader(label: 'Loading your credit workspace…');
    }

    final completed = completedReports(
      dashboard?.reports ?? const <BureauReport>[],
    );
    final best =
        _selectedReport(completed) ??
        (completed.isEmpty ? null : completed.first);

    final user = AppScope.of(context).auth.customer?.user;
    final fullName = user?.fullName ?? '';
    final parts = fullName.split(' ').where((part) => part.isNotEmpty).toList();
    final firstName = parts.isEmpty ? 'there' : parts.first;
    final initials = parts.take(2).map((part) => part[0].toUpperCase()).join();

    final overdue = best?.overdueAccounts;
    final reportDate = best == null
        ? null
        : (best.reportDate ?? best.requestedAt);

    final padding = MediaQuery.paddingOf(context);
    final needsProfile = dashboard != null && dashboard.profile == null;
    final alerts = buildNotifications(
      dashboard,
    ).where((item) => item.important).length;
    return ColoredBox(
      color: AppColors.bg,
      child: RefreshIndicator(
        color: AppColors.blue,
        onRefresh: controller.dashboard.refresh,
        child: ListView(
          padding: EdgeInsets.only(bottom: padding.bottom + 28),
          children: [
            // The quick-actions card overlaps the bottom of the curved hero.
            Stack(
              children: [
                Padding(
                  padding: const EdgeInsets.only(bottom: 56),
                  child: HomeHero(
                    firstName: firstName,
                    initials: initials.isEmpty ? 'S' : initials,
                    topInset: padding.top,
                    alerts: alerts,
                    report: best,
                    completed: completed,
                    reportDate: reportDate == null
                        ? null
                        : formatReportDate(reportDate),
                    needsProfile: needsProfile,
                    onSelectBureau: (bureau) =>
                        setState(() => _selected = bureau),
                  ),
                ),
                Positioned(
                  left: 16,
                  right: 16,
                  bottom: 0,
                  child: SlideUpAnimation(
                    delay: const Duration(milliseconds: 150),
                    child: HomeQuickActions(
                      actions: [
                        (
                          icon: 'f81d610aca38a64f',
                          label: 'Full Report',
                          onTap: () => best == null
                              ? context.push('/reports')
                              : context.push('/report/${best.requestId}'),
                        ),
                        (
                          icon: 'f1bb395a241f532b',
                          label: 'Score Simulator',
                          onTap: () => best?.creditScore == null
                              ? context.push('/reports')
                              : showScorePredictor(context, best!),
                        ),
                        (
                          icon: '78da614c0f6c1161',
                          label: 'Improve Score',
                          onTap: () => context.go('/guides'),
                        ),
                        (
                          icon: '7e7a446b84557e61',
                          label: 'Ask Neha',
                          onTap: () => context.push('/assistant'),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 20, 16, 0),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (state.error.isNotEmpty)
                    ErrorBanner(
                      message: state.error,
                      onRetry: controller.dashboard.reload,
                    ),
                  if (needsProfile) const CompleteProfileBanner(),
                  if (overdue != null && overdue > 0) ...[
                    _AlertTile(
                      text:
                          '$overdue overdue ${overdue == 1 ? 'account needs' : 'accounts need'} attention',
                      onTap: () => context.push('/reports'),
                    ),
                    const SizedBox(height: 18),
                  ],
                  if (best != null) ...[
                    HomeSectionTitle(
                      title: 'What affects your score',
                      subtitle: 'From your ${best.bureau.displayName} report',
                    ),
                    CreditFactorStrip(report: best),
                    const SizedBox(height: 24),
                  ],
                  const HomeSectionTitle(
                    title: 'Explore products',
                    subtitle: 'Loans, cards and savings for your profile',
                  ),
                  const ProductGrid(),
                  const SizedBox(height: 24),
                  const OfferCarousel(),
                  const SizedBox(height: 24),
                  if (best == null) ...[
                    const HomeSectionTitle(
                      title: 'Your credit journey',
                      subtitle: 'Four steps to a healthier credit profile',
                    ),
                    CreditJourney(
                      profileDone: dashboard?.profile != null,
                      reportDone: completed.isNotEmpty,
                    ),
                    const SizedBox(height: 24),
                  ],
                  const HomeSectionTitle(
                    title: 'Know your score range',
                    subtitle: 'What lenders see at each level',
                  ),
                  ScoreRangeCard(score: best?.creditScore),
                  const SizedBox(height: 24),
                  if (best != null) ...[
                    HomeSectionTitle(
                      title: 'Your credit report',
                      action: 'View all',
                      onAction: () => context.push('/reports'),
                    ),
                    UnderlineTabs<HomeTab>(
                      options: homeTabOptions,
                      selected: _tab,
                      onChanged: (tab) => setState(() => _tab = tab),
                    ),
                    const SizedBox(height: 14),
                    HomeTabContent(tab: _tab, best: best),
                    const SizedBox(height: 20),
                  ],
                  const HomeSectionTitle(
                    title: 'Watch & learn',
                    subtitle: 'Credit basics in under a minute',
                  ),
                  const HomeVideos(),
                  const SizedBox(height: 24),
                  HomeSectionTitle(
                    title: 'Credit guides',
                    action: 'See all',
                    onAction: () => context.go('/guides'),
                  ),
                  const HomeGuides(),
                  const SizedBox(height: 14),
                  _AskNehaCard(onTap: () => context.push('/assistant')),
                  const SizedBox(height: 24),
                  const HomeImpact(),
                  const SizedBox(height: 20),
                  const TrustFooter(),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  BureauReport? _selectedReport(List<BureauReport> completed) {
    final selected = _selected;
    if (selected == null) return null;
    for (final report in completed) {
      if (report.bureau == selected) return report;
    }
    return null;
  }
}

String formatReportDate(String value) {
  final date = DateTime.tryParse(value);
  if (date == null) return value;
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  return '${date.day} ${months[date.month - 1]} ${date.year}';
}

class _AlertTile extends StatelessWidget {
  const _AlertTile({required this.text, required this.onTap});

  final String text;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      borderRadius: BorderRadius.circular(AppRadius.md),
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        decoration: BoxDecoration(
          color: AppColors.errorFill,
          borderRadius: BorderRadius.circular(AppRadius.md),
        ),
        child: Row(
          children: [
            const Icon(Icons.error_rounded, color: AppColors.red, size: 22),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                text,
                style: const TextStyle(
                  color: AppColors.red,
                  fontSize: 13,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
            const Icon(Icons.chevron_right_rounded, color: AppColors.red),
          ],
        ),
      ),
    );
  }
}

class _AskNehaCard extends StatelessWidget {
  const _AskNehaCard({required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      borderRadius: BorderRadius.circular(AppRadius.md),
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          gradient: const LinearGradient(
            begin: Alignment.centerLeft,
            end: Alignment.centerRight,
            colors: [Colors.white, Color(0xFFEAF3FF)],
          ),
          borderRadius: BorderRadius.circular(AppRadius.lg),
          border: Border.all(color: const Color(0xFFD6E6FA)),
          boxShadow: AppShadow.card,
        ),
        child: Row(
          children: [
            SizedBox(
              width: 60,
              height: 60,
              child: Stack(
                clipBehavior: Clip.none,
                children: [
                  Container(
                    width: 60,
                    height: 60,
                    padding: const EdgeInsets.all(3),
                    decoration: const BoxDecoration(
                      shape: BoxShape.circle,
                      gradient: LinearGradient(
                        colors: [AppColors.buttonBlue, Color(0xFF7CC4FF)],
                      ),
                    ),
                    child: Container(
                      padding: const EdgeInsets.all(2),
                      decoration: const BoxDecoration(
                        color: Colors.white,
                        shape: BoxShape.circle,
                      ),
                      child: ClipOval(
                        child: SvgPicture.asset(
                          'assets/brand/neha-avatar.svg',
                          fit: BoxFit.cover,
                        ),
                      ),
                    ),
                  ),
                  Positioned(
                    right: 0,
                    bottom: 2,
                    child: Container(
                      width: 14,
                      height: 14,
                      decoration: BoxDecoration(
                        color: AppColors.green,
                        shape: BoxShape.circle,
                        border: Border.all(color: Colors.white, width: 2),
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 14),
            const Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Text(
                        'Ask Neha',
                        style: TextStyle(
                          color: AppColors.navy,
                          fontSize: 14,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                      SizedBox(width: 6),
                      AppPill(label: 'AI', color: AppColors.violet),
                    ],
                  ),
                  SizedBox(height: 2),
                  Text(
                    'Get personalised insights, tips and answers about your credit score.',
                    style: TextStyle(color: AppColors.muted, fontSize: 11),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 10),
            Container(
              width: 36,
              height: 36,
              decoration: const BoxDecoration(
                color: AppColors.blue,
                shape: BoxShape.circle,
              ),
              child: const Icon(
                Icons.arrow_forward_rounded,
                color: Colors.white,
                size: 18,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
