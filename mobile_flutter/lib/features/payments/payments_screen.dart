import 'package:flutter/material.dart' hide Text;
import 'package:scorenow_mobile/core/app_text.dart';
import 'package:go_router/go_router.dart';
import 'package:scorenow_mobile/core/format.dart';
import 'package:scorenow_mobile/core/theme.dart';
import 'package:scorenow_mobile/features/dashboard/completed_reports.dart';
import 'package:scorenow_mobile/features/dashboard/dashboard_scope.dart';
import 'package:scorenow_mobile/features/home/report_detail_section.dart';
import 'package:scorenow_mobile/features/payments/payment_history.dart';
import 'package:scorenow_mobile/models/report.dart';
import 'package:scorenow_mobile/widgets/app_pill.dart';
import 'package:scorenow_mobile/widgets/app_scaffold.dart';
import 'package:scorenow_mobile/widgets/brand_spinner.dart';
import 'package:scorenow_mobile/widgets/feedback_widgets.dart';
import 'package:scorenow_mobile/widgets/underline_tabs.dart';

class PaymentsScreen extends StatelessWidget {
  const PaymentsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final controller = DashboardScope.of(context);
    final state = controller.dashboard;
    final dashboard = state.data;
    if (state.loading && dashboard == null) {
      return const FullScreenLoader(label: 'Loading your payments…');
    }

    final completed = completedReports(
      dashboard?.reports ?? const <BureauReport>[],
    );
    final best = completed.isEmpty ? null : completed.first;

    return AppScreen(
      onRefresh: state.refresh,
      header: const ScreenHeader(
        title: 'Payments',
        subtitle: 'Your loans and repayments',
      ),
      children: [
        if (state.error.isNotEmpty)
          ErrorBanner(message: state.error, onRetry: state.reload),
        if (best == null)
          const EmptyState(
            title: 'No payment data yet',
            text: 'Get a report to see your loans and payments.',
          )
        else
          ReportDetailSection(
            requestId: best.requestId,
            builder: (context, detail) =>
                _PaymentsBody(detail: detail, best: best),
          ),
      ],
    );
  }
}

enum _LoanFilter { all, defaulted, running, closed }

const _loanFilterOptions = [
  (value: _LoanFilter.all, label: 'All'),
  (value: _LoanFilter.defaulted, label: 'Overdue'),
  (value: _LoanFilter.running, label: 'Active'),
  (value: _LoanFilter.closed, label: 'Closed'),
];

bool _isDefaulted(ReportAccount account) => (account.overdueAmount ?? 0) > 0;

bool _isRunning(ReportAccount account) =>
    account.status == 'active' && !_isDefaulted(account);

bool _isActive(ReportAccount account) => account.status == 'active';

class _PaymentsBody extends StatefulWidget {
  const _PaymentsBody({required this.detail, required this.best});

  final ReportDetail detail;
  final BureauReport best;

  @override
  State<_PaymentsBody> createState() => _PaymentsBodyState();
}

class _PaymentsBodyState extends State<_PaymentsBody> {
  _LoanFilter _filter = _LoanFilter.all;
  String _query = '';

  bool _matchesFilter(ReportAccount account) => switch (_filter) {
    _LoanFilter.all => true,
    _LoanFilter.defaulted => _isDefaulted(account),
    _LoanFilter.running => _isActive(account),
    _LoanFilter.closed => account.status == 'closed' && !_isDefaulted(account),
  };

  @override
  Widget build(BuildContext context) {
    final accounts = widget.detail.accounts;
    final defaulted = accounts.where(_isDefaulted).toList();
    final active = accounts.where((a) => a.status == 'active').toList();
    final closedCount = accounts
        .where((a) => a.status == 'closed' && !_isDefaulted(a))
        .length;
    final totalOutstanding = active.fold<num>(
      0,
      (sum, account) => sum + (account.currentBalance ?? 0),
    );
    final totalEmi = accounts
        .where(
          (account) =>
              _isRunning(account) ||
              (_isDefaulted(account) && account.status == 'active'),
        )
        .fold<num>(0, (sum, account) => sum + (account.emiAmount ?? 0));
    final totalOverdue = defaulted.fold<num>(
      0,
      (sum, account) => sum + (account.overdueAmount ?? 0),
    );

    final query = _query.trim().toLowerCase();
    final visible =
        accounts
            .where(
              (account) =>
                  _matchesFilter(account) &&
                  (query.isEmpty ||
                      account.lender.toLowerCase().contains(query) ||
                      (account.accountNumber ?? '').toLowerCase().contains(
                        query,
                      )),
            )
            .toList()
          ..sort(
            (a, b) => (_isDefaulted(b) ? 1 : 0) - (_isDefaulted(a) ? 1 : 0),
          );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _PaymentsHero(
          emi: formatMoney(totalEmi),
          overdue: formatMoney(totalOverdue),
          hasOverdue: totalOverdue > 0,
          overdueCount: defaulted.length,
          outstanding: formatMoney(totalOutstanding),
          totalLoans: accounts.length,
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(
              child: _StatTile(
                label: 'Active',
                value: '${active.length}',
                color: AppColors.blue,
                selected: _filter == _LoanFilter.running,
                onTap: () => setState(() => _filter = _LoanFilter.running),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: _StatTile(
                label: 'Overdue',
                value: '${defaulted.length}',
                color: AppColors.red,
                selected: _filter == _LoanFilter.defaulted,
                onTap: () => setState(() => _filter = _LoanFilter.defaulted),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: _StatTile(
                label: 'Closed',
                value: '$closedCount',
                color: AppColors.muted,
                selected: _filter == _LoanFilter.closed,
                onTap: () => setState(() => _filter = _LoanFilter.closed),
              ),
            ),
          ],
        ),
        if (totalOverdue > 0) ...[
          const SizedBox(height: 14),
          _OverdueInsight(
            amount: formatMoney(totalOverdue),
            count: defaulted.length,
          ),
        ],
        const SizedBox(height: 16),
        UnderlineTabs<_LoanFilter>(
          options: _loanFilterOptions,
          selected: _filter,
          onChanged: (filter) => setState(() => _filter = filter),
        ),
        const SizedBox(height: 12),
        TextField(
          onChanged: (value) => setState(() => _query = value),
          decoration: InputDecoration(
            hintText: 'Search by lender or account number',
            prefixIcon: const Icon(Icons.search_rounded),
            isDense: true,
            filled: true,
            fillColor: AppColors.fieldFill,
            border: OutlineInputBorder(
              borderRadius: BorderRadius.circular(AppRadius.md),
              borderSide: const BorderSide(color: AppColors.cardBorder),
            ),
            enabledBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(AppRadius.md),
              borderSide: const BorderSide(color: AppColors.cardBorder),
            ),
          ),
        ),
        const SizedBox(height: 12),
        if (visible.isEmpty)
          const EmptyState(
            title: 'No loans found',
            text: 'Try another filter or search.',
          )
        else
          for (final account in visible)
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: _LoanCard(
                account: account,
                onHelp: () => context.go('/build-score'),
              ),
            ),
        const SizedBox(height: 6),
        PaymentHistory(months: widget.best.paymentMonths),
      ],
    );
  }
}

class _StatTile extends StatelessWidget {
  const _StatTile({
    required this.label,
    required this.value,
    required this.color,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final String value;
  final Color color;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      borderRadius: BorderRadius.circular(AppRadius.md),
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 180),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
        decoration: BoxDecoration(
          color: selected ? color.withValues(alpha: 0.08) : Colors.white,
          borderRadius: BorderRadius.circular(AppRadius.md),
          border: Border.all(
            color: selected ? color : AppColors.cardBorder,
            width: selected ? 1.5 : 1,
          ),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  width: 8,
                  height: 8,
                  decoration: BoxDecoration(
                    color: color,
                    shape: BoxShape.circle,
                  ),
                ),
                const SizedBox(width: 6),
                Text(
                  label,
                  style: const TextStyle(
                    color: AppColors.muted,
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 4),
            Text(
              value,
              style: TextStyle(
                fontFamily: AppDesign.headingFont,
                color: color == AppColors.muted ? AppColors.navy : color,
                fontSize: 22,
                fontWeight: FontWeight.w800,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

// Overdue amounts weigh most on the score, so point the customer to expert help.
class _OverdueInsight extends StatelessWidget {
  const _OverdueInsight({required this.amount, required this.count});

  final String amount;
  final int count;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: const Color(0xFFFFF4F4),
        borderRadius: BorderRadius.circular(AppRadius.md),
        border: Border.all(color: const Color(0xFFF7C9CB)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Icon(Icons.trending_down_rounded, color: AppColors.red),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Overdue payments are pulling your score down',
                      style: TextStyle(
                        color: AppColors.navy,
                        fontSize: 14,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      'Clearing $amount across $count account${count == 1 ? '' : 's'} is the fastest way to raise your score. Our expert can help you plan settlements with each lender.',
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
          Align(
            alignment: Alignment.centerRight,
            child: FilledButton.icon(
              style: FilledButton.styleFrom(
                backgroundColor: AppColors.red,
                minimumSize: const Size(0, 40),
                shape: const StadiumBorder(),
              ),
              onPressed: () => context.go('/build-score'),
              icon: const Icon(Icons.support_agent_rounded, size: 18),
              label: const Text('Get expert help'),
            ),
          ),
        ],
      ),
    );
  }
}

class _PaymentsHero extends StatelessWidget {
  const _PaymentsHero({
    required this.emi,
    required this.overdue,
    required this.hasOverdue,
    required this.overdueCount,
    required this.outstanding,
    required this.totalLoans,
  });

  final String emi;
  final String overdue;
  final bool hasOverdue;
  final int overdueCount;
  final String outstanding;
  final int totalLoans;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: [AppColors.blue, AppColors.blueBright],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(AppRadius.lg),
        boxShadow: AppShadow.card,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Monthly EMI',
                      style: TextStyle(color: Colors.white70, fontSize: 13),
                    ),
                    const SizedBox(height: 4),
                    FittedBox(
                      fit: BoxFit.scaleDown,
                      child: Text(
                        emi,
                        style: TextStyle(
                          fontFamily: AppDesign.headingFont,
                          color: Colors.white,
                          fontSize: 30,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  const Text(
                    'Total outstanding',
                    style: TextStyle(color: Colors.white70, fontSize: 12),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    outstanding,
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 17,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  Text(
                    '$totalLoans loan${totalLoans == 1 ? '' : 's'} on report',
                    style: const TextStyle(
                      color: Colors.white70,
                      fontSize: 11.5,
                    ),
                  ),
                ],
              ),
            ],
          ),
          const SizedBox(height: 14),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            decoration: BoxDecoration(
              color: Colors.white.withValues(alpha: 0.14),
              borderRadius: BorderRadius.circular(14),
            ),
            child: Row(
              children: [
                Icon(
                  hasOverdue
                      ? Icons.error_outline_rounded
                      : Icons.check_circle_outline_rounded,
                  color: hasOverdue ? const Color(0xFFFFB4B4) : Colors.white,
                  size: 20,
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    hasOverdue
                        ? '$overdue overdue on $overdueCount account${overdueCount == 1 ? '' : 's'}'
                        : 'No overdue payments. Great job!',
                    style: const TextStyle(
                      color: Colors.white,
                      fontWeight: FontWeight.w600,
                      fontSize: 13,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _LoanCard extends StatelessWidget {
  const _LoanCard({required this.account, required this.onHelp});

  final ReportAccount account;
  final VoidCallback onHelp;

  @override
  Widget build(BuildContext context) {
    final defaulted = _isDefaulted(account);
    final closed = account.status == 'closed';
    final statusLabel = defaulted
        ? 'Overdue'
        : (account.status.isEmpty ? 'Unknown' : account.status);
    final statusColor = defaulted
        ? AppColors.red
        : (closed ? AppColors.muted : AppColors.green);
    final details = [
      account.type,
      if (account.accountNumber != null) account.accountNumber!,
    ].join(' · ');

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(AppRadius.lg),
        boxShadow: AppShadow.card,
        border: defaulted
            ? Border.all(color: AppColors.red.withValues(alpha: 0.35))
            : null,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 40,
                height: 40,
                margin: const EdgeInsets.only(right: 12),
                decoration: BoxDecoration(
                  color: statusColor.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(
                  Icons.account_balance_rounded,
                  color: statusColor,
                  size: 22,
                ),
              ),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      account.lender,
                      style: const TextStyle(
                        color: AppColors.navy,
                        fontSize: 15,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      details,
                      style: const TextStyle(
                        color: AppColors.muted,
                        fontSize: 12,
                      ),
                    ),
                  ],
                ),
              ),
              AppPill(label: statusLabel, color: statusColor),
            ],
          ),
          const SizedBox(height: 14),
          Row(
            children: [
              Expanded(
                child: _Figure(
                  label: 'EMI',
                  value: formatMoney(account.emiAmount),
                ),
              ),
              Expanded(
                child: _Figure(
                  label: 'Outstanding',
                  value: formatMoney(account.currentBalance),
                ),
              ),
              Expanded(
                child: _Figure(
                  label: 'Overdue',
                  value: formatMoney(account.overdueAmount ?? 0),
                  color: defaulted ? AppColors.red : AppColors.navy,
                ),
              ),
            ],
          ),
          if (account.lastPaymentOn != null) ...[
            const SizedBox(height: 10),
            Text(
              'Last payment: ${formatDate(account.lastPaymentOn)}',
              style: const TextStyle(color: AppColors.muted, fontSize: 12),
            ),
          ],
          if (defaulted) ...[
            const SizedBox(height: 12),
            SizedBox(
              width: double.infinity,
              height: 44,
              child: OutlinedButton.icon(
                style: OutlinedButton.styleFrom(
                  shape: const StadiumBorder(),
                  foregroundColor: AppColors.red,
                  side: const BorderSide(color: AppColors.red),
                ),
                onPressed: onHelp,
                icon: const Icon(Icons.support_agent_rounded, size: 18),
                label: const Text('Get help to clear this'),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _Figure extends StatelessWidget {
  const _Figure({
    required this.label,
    required this.value,
    this.color = AppColors.navy,
  });

  final String label;
  final String value;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: const TextStyle(color: AppColors.muted, fontSize: 11),
        ),
        const SizedBox(height: 4),
        FittedBox(
          fit: BoxFit.scaleDown,
          alignment: Alignment.centerLeft,
          child: Text(
            value,
            style: TextStyle(
              color: color,
              fontSize: 14,
              fontWeight: FontWeight.w800,
            ),
          ),
        ),
      ],
    );
  }
}
