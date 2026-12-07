import 'package:flutter/material.dart' hide Text;
import 'package:scorenow_mobile/core/app_text.dart';
import 'package:go_router/go_router.dart';
import 'package:scorenow_mobile/core/app_services.dart';
import 'package:scorenow_mobile/core/theme.dart';
import 'package:scorenow_mobile/features/home/home_screen.dart'
    show formatReportDate;
import 'package:scorenow_mobile/widgets/app_scaffold.dart';
import 'package:scorenow_mobile/widgets/feedback_widgets.dart';

const _steps = ['requested', 'contacted', 'in_progress', 'completed'];
const _stepLabels = ['Received', 'Contacted', 'In progress', 'Done'];
const _kindLabels = {
  'build_score': 'Build Score',
  'eligibility': 'Eligibility check',
  'callback': 'Callback',
};
const _kindIcons = {
  'build_score': Icons.rocket_launch_rounded,
  'eligibility': Icons.fact_check_rounded,
  'callback': Icons.phone_callback_rounded,
};

class _Request {
  _Request(Map<String, dynamic> json)
    : kind = json['kind'] as String? ?? 'build_score',
      title = json['title'] as String? ?? '',
      status = json['status'] as String? ?? 'requested',
      staffNote = json['staffNote'] as String?,
      createdAt = json['createdAt'] as String? ?? '';

  final String kind;
  final String title;
  final String status;
  final String? staffNote;
  final String createdAt;

  bool get open => status != 'completed' && status != 'closed';
}

// Every request the customer has sent, with the status the Scorenow team sets in the admin console.
class MyRequestsScreen extends StatefulWidget {
  const MyRequestsScreen({super.key});

  @override
  State<MyRequestsScreen> createState() => _MyRequestsScreenState();
}

class _MyRequestsScreenState extends State<MyRequestsScreen> {
  List<_Request>? _requests;
  String _error = '';
  bool _started = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    _load();
  }

  Future<void> _load() async {
    final services = AppScope.of(context);
    try {
      final data = await services.api.request(
        'GET',
        '/api/customer-requests',
        token: services.auth.customer?.token,
      );
      final list = (data['requests'] as List? ?? const [])
          .map((item) => _Request(item as Map<String, dynamic>))
          .toList();
      if (mounted) {
        setState(() {
          _requests = list;
          _error = '';
        });
      }
    } catch (caught) {
      if (mounted) setState(() => _error = caught.toString());
    }
  }

  @override
  Widget build(BuildContext context) {
    final requests = _requests;
    final open = requests?.where((r) => r.open).toList() ?? const <_Request>[];
    final past = requests?.where((r) => !r.open).toList() ?? const <_Request>[];
    return AppScreen(
      onRefresh: _load,
      header: const ScreenHeader(
        title: 'My requests',
        subtitle: 'Track every request you have sent to Scorenow',
      ),
      children: [
        if (_error.isNotEmpty)
          ErrorBanner(message: _error, onRetry: _load)
        else if (requests == null)
          const Padding(
            padding: EdgeInsets.all(32),
            child: Center(child: CircularProgressIndicator()),
          )
        else if (requests.isEmpty)
          _empty(context)
        else ...[
          for (final request in open) _RequestCard(request: request),
          if (past.isNotEmpty) ...[
            const Padding(
              padding: EdgeInsets.fromLTRB(2, 12, 0, 10),
              child: Text(
                'Past requests',
                style: TextStyle(
                  color: AppColors.navy,
                  fontSize: 16,
                  fontWeight: FontWeight.w800,
                ),
              ),
            ),
            for (final request in past) _RequestCard(request: request),
          ],
        ],
      ],
    );
  }

  Widget _empty(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(AppRadius.lg),
        border: Border.all(color: AppColors.cardBorder),
      ),
      child: Column(
        children: [
          Icon(Icons.inbox_rounded, size: 44, color: AppColors.blue),
          const SizedBox(height: 10),
          const Text(
            'No requests yet',
            style: TextStyle(
              color: AppColors.navy,
              fontSize: 16,
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 4),
          const Text(
            'Ask an expert to call you, or check your eligibility for a loan or card. Your requests show up here.',
            textAlign: TextAlign.center,
            style: TextStyle(color: AppColors.muted, fontSize: 13),
          ),
          const SizedBox(height: 14),
          FilledButton(
            style: FilledButton.styleFrom(shape: const StadiumBorder()),
            onPressed: () => context.go('/build-score'),
            child: const Text('Talk to an expert'),
          ),
        ],
      ),
    );
  }
}

class _RequestCard extends StatelessWidget {
  const _RequestCard({required this.request});

  final _Request request;

  @override
  Widget build(BuildContext context) {
    final closed = request.status == 'closed';
    final current = _steps.indexOf(request.status);
    final note = request.staffNote ?? '';
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(AppRadius.lg),
        border: Border.all(color: AppColors.cardBorder),
        boxShadow: AppShadow.card,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Container(
                width: 38,
                height: 38,
                decoration: const BoxDecoration(
                  color: AppColors.sky,
                  shape: BoxShape.circle,
                ),
                child: Icon(
                  _kindIcons[request.kind] ?? Icons.inbox_rounded,
                  color: AppColors.blue,
                  size: 19,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      request.title,
                      style: const TextStyle(
                        color: AppColors.navy,
                        fontSize: 15,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    Text(
                      '${_kindLabels[request.kind] ?? 'Request'} • ${formatReportDate(request.createdAt)}',
                      style: const TextStyle(
                        color: AppColors.muted,
                        fontSize: 12,
                      ),
                    ),
                  ],
                ),
              ),
              _StatusPill(status: request.status),
            ],
          ),
          const SizedBox(height: 14),
          if (closed)
            const Text(
              'This request was closed by our team.',
              style: TextStyle(color: AppColors.muted, fontSize: 13),
            )
          else
            Row(
              children: [
                for (var i = 0; i < _steps.length; i++) ...[
                  Expanded(
                    child: Column(
                      children: [
                        Container(
                          height: 6,
                          decoration: BoxDecoration(
                            color: i <= current
                                ? AppColors.green
                                : AppColors.line,
                            borderRadius: BorderRadius.circular(3),
                          ),
                        ),
                        const SizedBox(height: 6),
                        Text(
                          _stepLabels[i],
                          style: TextStyle(
                            color: i <= current
                                ? AppColors.navy
                                : AppColors.placeholder,
                            fontSize: 10.5,
                            fontWeight: i == current
                                ? FontWeight.w800
                                : FontWeight.w600,
                          ),
                        ),
                      ],
                    ),
                  ),
                  if (i < _steps.length - 1) const SizedBox(width: 4),
                ],
              ],
            ),
          if (note.isNotEmpty) ...[
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: AppColors.sky,
                borderRadius: BorderRadius.circular(12),
              ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(
                    Icons.support_agent_rounded,
                    size: 18,
                    color: AppColors.blue,
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      note,
                      style: const TextStyle(
                        color: AppColors.navy,
                        fontSize: 13,
                        height: 1.35,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _StatusPill extends StatelessWidget {
  const _StatusPill({required this.status});

  final String status;

  @override
  Widget build(BuildContext context) {
    final color = switch (status) {
      'completed' => AppColors.green,
      'closed' => AppColors.muted,
      'requested' => AppColors.blue,
      _ => AppColors.scoreAverage,
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(AppRadius.pill),
      ),
      child: Text(
        switch (status) {
          'requested' => 'Received',
          'contacted' => 'Contacted',
          'in_progress' => 'In progress',
          'completed' => 'Done',
          _ => 'Closed',
        },
        style: TextStyle(
          color: color,
          fontSize: 11,
          fontWeight: FontWeight.w800,
        ),
      ),
    );
  }
}
