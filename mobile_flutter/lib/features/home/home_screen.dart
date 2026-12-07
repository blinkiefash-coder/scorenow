import 'package:flutter/material.dart' hide Text;
import 'package:scorenow_mobile/core/app_text.dart';
import 'package:scorenow_mobile/features/notifications/notifications_screen.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:go_router/go_router.dart';
import 'package:scorenow_mobile/core/app_services.dart';
import 'package:scorenow_mobile/core/format.dart';
import 'package:scorenow_mobile/core/remote_config.dart';
import 'package:scorenow_mobile/core/theme.dart';
import 'package:scorenow_mobile/features/credit_score/score_change.dart';
import 'package:scorenow_mobile/features/cms/cms_blocks.dart';
import 'package:scorenow_mobile/features/dashboard/completed_reports.dart';
import 'package:scorenow_mobile/features/dashboard/dashboard_scope.dart';
import 'package:scorenow_mobile/features/home/home_explore.dart';
import 'package:scorenow_mobile/features/home/home_hero.dart';
import 'package:scorenow_mobile/features/home/home_more.dart';
import 'package:scorenow_mobile/features/home/home_announcement.dart';
import 'package:scorenow_mobile/features/landing/assessment_api.dart';
import 'package:scorenow_mobile/models/report.dart';
import 'package:scorenow_mobile/widgets/animations.dart';
import 'package:scorenow_mobile/widgets/app_pill.dart';
import 'package:scorenow_mobile/widgets/brand_spinner.dart';
import 'package:scorenow_mobile/widgets/feedback_widgets.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  BureauId? _selected;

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
    final remote = AppScope.of(context).remoteConfig;
    return ListenableBuilder(
      listenable: remote,
      builder: (context, _) {
        final config = remote.config;
        final sections = _sections(
          context,
          best: best,
          overdue: overdue ?? 0,
          profileDone: dashboard?.profile != null,
          reportDone: completed.isNotEmpty,
          quickActions: config.quickActions,
        );
        return ColoredBox(
          color: AppColors.bg,
          child: RefreshIndicator(
            color: AppColors.blue,
            onRefresh: () async {
              await Future.wait([
                controller.dashboard.refresh(),
                remote.refresh(),
              ]);
            },
            child: ListView(
              padding: EdgeInsets.only(bottom: padding.bottom + 28),
              children: [
                HomeHero(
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
                  change: best == null
                      ? null
                      : scoreChangeFor(
                          dashboard?.history ?? const [],
                          best.bureau,
                        ),
                ),
                if (config.announcementEnabled &&
                    config.announcementText.isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 14, 16, 0),
                    child: HomeAnnouncement(config: config),
                  ),
                if (state.error.isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 14, 16, 0),
                    child: ErrorBanner(
                      message: state.error,
                      onRetry: controller.dashboard.reload,
                    ),
                  ),
                const SizedBox(height: 14),
                for (final section in _ordered(sections, config.home))
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 0, 16, 0),
                    child: section,
                  ),
              ],
            ),
          ),
        );
      },
    );
  }

  // Built-in Home sections by key. Each ends with its own spacing; null means "nothing to show now".
  Map<String, Widget? Function(String title, String subtitle)> _sections(
    BuildContext context, {
    required BureauReport? best,
    required int overdue,
    required bool profileDone,
    required bool reportDone,
    required List<MobileQuickAction> quickActions,
  }) {
    Widget titled(String title, String subtitle, Widget child) => Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (title.isNotEmpty)
          HomeSectionTitle(
            title: title,
            subtitle: subtitle.isEmpty ? null : subtitle,
          ),
        child,
      ],
    );
    return {
      'quick_actions': (title, subtitle) => Padding(
        padding: const EdgeInsets.only(bottom: 22),
        child: titled(
          title,
          subtitle,
          SlideUpAnimation(
            delay: const Duration(milliseconds: 150),
            child: HomeQuickActions(
              actions: quickActions.isEmpty
                  ? [
                      (
                        icon: '7e7a446b84557e61',
                        label: 'Ask Neha',
                        onTap: () => context.push('/assistant'),
                      ),
                      (
                        icon: '595dc8b28b982a37',
                        label: 'Help & Support',
                        onTap: () => context.push('/support'),
                      ),
                      (
                        icon: '953d8caf7b33e789',
                        label: 'Learn',
                        onTap: () => context.push('/guides'),
                      ),
                      (
                        icon: 'ee4e7008110907f5',
                        label: 'My Profile',
                        onTap: () => context.go('/profile'),
                      ),
                    ]
                  : [
                      for (final action in quickActions)
                        (
                          icon: homeIconHash(action.icon),
                          label: action.label,
                          onTap: () => openCmsLink(context, action.link),
                        ),
                    ],
            ),
          ),
        ),
      ),
      'snapshot': (title, subtitle) => best == null
          ? null
          : Padding(
              padding: const EdgeInsets.only(bottom: 24),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  HomeSectionTitle(
                    title: title.isNotEmpty ? title : 'Credit snapshot',
                    subtitle: subtitle.isNotEmpty
                        ? subtitle
                        : 'From your ${best.bureau.displayName} report',
                    action: 'Details',
                    onAction: () => context.go('/credit-score'),
                  ),
                  _Snapshot(report: best),
                  const SizedBox(height: 14),
                  _TopAction(report: best, overdue: overdue),
                ],
              ),
            ),
      'loans_cards': (title, subtitle) => Padding(
        padding: const EdgeInsets.only(bottom: 14),
        child: ProductSection(
          title: title.isNotEmpty ? title : 'Loans & Cards',
          items: [
            (
              icon: '1d4a9bf1ec71ab79',
              label: 'Credit Cards',
              tag: 'Popular',
              onTap: () => context.push('/credit-cards'),
            ),
            (
              icon: 'd2cf65475ec75a74',
              label: 'Personal Loan',
              tag: null,
              onTap: () => context.push('/products'),
            ),
            (
              icon: '1bcac97a1936ebb9',
              label: 'Home Loan',
              tag: null,
              onTap: () => context.push('/products'),
            ),
            (
              icon: '0b1794fb465020f2',
              label: 'Business Loan',
              tag: null,
              onTap: () => context.push('/products'),
            ),
          ],
        ),
      ),
      'grow_money': (title, subtitle) => Padding(
        padding: const EdgeInsets.only(bottom: 14),
        child: ProductSection(
          title: title.isNotEmpty ? title : 'Grow your money',
          accentColor: AppColors.green,
          items: [
            (
              icon: '1c2db40da8b9f3b7',
              label: 'Fixed Deposits',
              tag: null,
              onTap: () => context.push('/fixed-deposits'),
            ),
            (
              icon: '1d4a9bf1ec71ab79',
              label: 'FD-backed Cards',
              tag: null,
              onTap: () => context.push('/credit-cards'),
            ),
            (
              icon: '88ec06fd2a7fc36c',
              label: 'Money Tips',
              tag: null,
              onTap: () => context.push('/guides'),
            ),
          ],
        ),
      ),
      'build_score': (title, subtitle) => Padding(
        padding: const EdgeInsets.only(bottom: 24),
        child: titled(title, subtitle, const _BuildScoreCard()),
      ),
      'offers': (title, subtitle) => Padding(
        padding: const EdgeInsets.only(bottom: 24),
        child: titled(title, subtitle, const OfferCarousel()),
      ),
      'journey': (title, subtitle) => best != null
          ? null
          : Padding(
              padding: const EdgeInsets.only(bottom: 24),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  HomeSectionTitle(
                    title: title.isNotEmpty ? title : 'Your credit journey',
                    subtitle: subtitle.isNotEmpty
                        ? subtitle
                        : 'Four steps to a healthier credit profile',
                  ),
                  CreditJourney(
                    profileDone: profileDone,
                    reportDone: reportDone,
                  ),
                ],
              ),
            ),
      'videos': (title, subtitle) => Padding(
        padding: const EdgeInsets.only(bottom: 24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            HomeSectionTitle(
              title: title.isNotEmpty ? title : 'Watch & learn',
              subtitle: subtitle.isNotEmpty
                  ? subtitle
                  : 'Credit basics in under a minute',
            ),
            const HomeVideos(),
          ],
        ),
      ),
      'guides': (title, subtitle) => Padding(
        padding: const EdgeInsets.only(bottom: 14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            HomeSectionTitle(
              title: title.isNotEmpty ? title : 'Credit guides',
              subtitle: subtitle.isEmpty ? null : subtitle,
              action: 'See all',
              onAction: () => context.push('/guides'),
            ),
            const HomeGuides(),
          ],
        ),
      ),
      'ask_neha': (title, subtitle) => Padding(
        padding: const EdgeInsets.only(bottom: 24),
        child: titled(
          title,
          subtitle,
          _AskNehaCard(onTap: () => context.push('/assistant')),
        ),
      ),
      'impact': (title, subtitle) => Padding(
        padding: const EdgeInsets.only(bottom: 24),
        child: titled(title, subtitle, const HomeImpact()),
      ),
      'explore_more': (title, subtitle) => Padding(
        padding: const EdgeInsets.only(bottom: 20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            HomeSectionTitle(
              title: title.isNotEmpty ? title : 'Explore more by us',
              subtitle: subtitle.isNotEmpty
                  ? subtitle
                  : 'More ways Scorenow can help',
            ),
            const ExploreMoreByUs(),
          ],
        ),
      ),
      'trust_footer': (title, subtitle) =>
          titled(title, subtitle, const TrustFooter()),
    };
  }

  // The owner's order from superadmin; an empty layout keeps the app's default order.
  List<Widget> _ordered(
    Map<String, Widget? Function(String title, String subtitle)> sections,
    List<MobileHomeItem> layout,
  ) {
    final result = <Widget>[];
    if (layout.isEmpty) {
      for (final entry in sections.entries) {
        final widget = entry.value('', '');
        if (widget != null) {
          result.add(AppEdit.section(entry.key, 'Section', widget));
        }
      }
      return result;
    }
    for (final item in layout) {
      if (item.hidden) continue;
      if (item.builtin.isNotEmpty) {
        final widget = sections[item.builtin]?.call(item.title, item.subtitle);
        if (widget != null) {
          result.add(AppEdit.section(item.id, 'Section', widget));
        }
        continue;
      }
      if (item.blocks.isEmpty && item.title.isEmpty) continue;
      result.add(
        AppEdit.section(item.id, 'Section', Padding(
          padding: const EdgeInsets.only(bottom: 8),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (item.title.isNotEmpty)
                HomeSectionTitle(
                  title: item.title,
                  subtitle: item.subtitle.isEmpty ? null : item.subtitle,
                ),
              CmsBlocksView(blocks: item.blocks),
            ],
          ),
        )),
      );
    }
    return result;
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

class _Snapshot extends StatelessWidget {
  const _Snapshot({required this.report});

  final BureauReport report;

  @override
  Widget build(BuildContext context) {
    final outstanding = num.tryParse(
      (report.totalOutstanding ?? '').replaceAll(RegExp(r'[^0-9.]'), ''),
    );
    final overdue = report.overdueAccounts;
    final enquiries = report.enquiriesLast6Months;
    return Row(
      children: [
        Expanded(
          child: _SnapshotTile(
            label: 'Outstanding',
            value: outstanding == null ? '—' : formatMoney(outstanding),
            icon: Icons.account_balance_wallet_outlined,
            color: AppColors.blue,
            onTap: () => context.go('/payments'),
          ),
        ),
        const SizedBox(width: 8),
        Expanded(
          child: _SnapshotTile(
            label: 'Overdue a/cs',
            value: overdue?.toString() ?? '—',
            icon: Icons.error_outline_rounded,
            color: (overdue ?? 0) > 0 ? AppColors.red : AppColors.green,
            onTap: () => context.go('/payments'),
          ),
        ),
        const SizedBox(width: 8),
        Expanded(
          child: _SnapshotTile(
            label: 'Enquiries (6m)',
            value: enquiries?.toString() ?? '—',
            icon: Icons.manage_search_rounded,
            color: (enquiries ?? 0) > 3
                ? AppColors.scoreAverage
                : AppColors.green,
            onTap: () => context.go('/credit-score'),
          ),
        ),
      ],
    );
  }
}

class _SnapshotTile extends StatelessWidget {
  const _SnapshotTile({
    required this.label,
    required this.value,
    required this.icon,
    required this.color,
    required this.onTap,
  });

  final String label;
  final String value;
  final IconData icon;
  final Color color;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      borderRadius: BorderRadius.circular(AppRadius.md),
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(AppRadius.md),
          border: Border.all(color: AppColors.cardBorder),
          boxShadow: AppShadow.card,
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: 30,
              height: 30,
              decoration: BoxDecoration(
                color: color.withValues(alpha: 0.12),
                borderRadius: BorderRadius.circular(9),
              ),
              child: Icon(icon, size: 17, color: color),
            ),
            const SizedBox(height: 8),
            FittedBox(
              fit: BoxFit.scaleDown,
              alignment: Alignment.centerLeft,
              child: Text(
                value,
                style: TextStyle(
                  fontFamily: AppDesign.headingFont,
                  color: color == AppColors.blue ? AppColors.navy : color,
                  fontSize: 18,
                  fontWeight: FontWeight.w800,
                ),
              ),
            ),
            Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(color: AppColors.muted, fontSize: 11),
            ),
          ],
        ),
      ),
    );
  }
}

// The single most useful next step for this customer's score, picked from their report.
class _TopAction extends StatelessWidget {
  const _TopAction({required this.report, required this.overdue});

  final BureauReport report;
  final int overdue;

  @override
  Widget build(BuildContext context) {
    final enquiries = report.enquiriesLast6Months ?? 0;
    final (Color color, IconData icon, String title, String text) = overdue > 0
        ? (
            AppColors.red,
            Icons.priority_high_rounded,
            'Clear overdue on $overdue account${overdue == 1 ? '' : 's'}',
            'Overdue payments pull your score down the most. Settling them is the fastest way up.',
          )
        : enquiries > 3
        ? (
            AppColors.scoreAverage,
            Icons.pause_circle_outline_rounded,
            'Pause new loan applications',
            '$enquiries enquiries in 6 months lowers your score. Space out new applications.',
          )
        : (
            AppColors.green,
            Icons.verified_rounded,
            'You are on track',
            'Keep paying on time and keep card usage under 30% to keep improving.',
          );
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(AppRadius.lg),
        border: Border.all(color: color.withValues(alpha: 0.4)),
        boxShadow: AppShadow.card,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  color: color.withValues(alpha: 0.12),
                  shape: BoxShape.circle,
                ),
                child: Icon(icon, color: color),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'TOP ACTION TO RAISE YOUR SCORE',
                      style: TextStyle(
                        color: color,
                        fontSize: 10,
                        fontWeight: FontWeight.w800,
                        letterSpacing: 0.6,
                      ),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      title,
                      style: const TextStyle(
                        color: AppColors.navy,
                        fontSize: 15,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      text,
                      style: const TextStyle(
                        color: AppColors.muted,
                        fontSize: 12.5,
                        height: 1.4,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: OutlinedButton(
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size(0, 42),
                    shape: const StadiumBorder(),
                  ),
                  onPressed: () =>
                      context.go(overdue > 0 ? '/payments' : '/credit-score'),
                  child: Text(overdue > 0 ? 'View accounts' : 'See details'),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: FilledButton(
                  style: FilledButton.styleFrom(
                    minimumSize: const Size(0, 42),
                    shape: const StadiumBorder(),
                  ),
                  onPressed: () => context.go('/build-score'),
                  child: const Text('Get expert help'),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _BuildScoreCard extends StatelessWidget {
  const _BuildScoreCard();

  @override
  Widget build(BuildContext context) {
    return InkWell(
      borderRadius: BorderRadius.circular(AppRadius.lg),
      onTap: () => context.go('/build-score'),
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: AppDesign.bannerGradient,
          ),
          borderRadius: BorderRadius.circular(AppRadius.lg),
          boxShadow: const [
            BoxShadow(
              color: Color(0x3308358A),
              blurRadius: 18,
              offset: Offset(0, 8),
            ),
          ],
        ),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Build your score with an expert',
                    style: TextStyle(
                      color: Colors.white,
                      fontSize: 16,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  const SizedBox(height: 4),
                  const Text(
                    'Fix report errors, improve your score or get loan-ready. We call you.',
                    style: TextStyle(
                      color: Color(0xFFD7EAFF),
                      fontSize: 12.5,
                      height: 1.35,
                    ),
                  ),
                  const SizedBox(height: 12),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 14,
                      vertical: 8,
                    ),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(AppRadius.pill),
                    ),
                    child: Text(
                      'Request a call',
                      style: TextStyle(
                        color: AppColors.blue,
                        fontSize: 13,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 8),
            Image.asset(
              'assets/icons-3d/image-78da614c0f6c1161.png',
              width: 86,
              height: 86,
            ),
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
                    decoration: BoxDecoration(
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
              decoration: BoxDecoration(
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
