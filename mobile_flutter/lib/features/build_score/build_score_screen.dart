import 'package:scorenow_mobile/core/remote_config.dart';
import 'package:flutter/material.dart' hide Text;
import 'package:scorenow_mobile/core/app_text.dart';
import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:scorenow_mobile/core/api.dart';
import 'package:scorenow_mobile/core/app_services.dart';
import 'package:scorenow_mobile/core/theme.dart';
import 'package:scorenow_mobile/features/home/home_explore.dart';
import 'package:scorenow_mobile/features/home/home_screen.dart'
    show formatReportDate;
import 'package:scorenow_mobile/widgets/app_button.dart';
import 'package:scorenow_mobile/widgets/app_field.dart';
import 'package:scorenow_mobile/widgets/app_scaffold.dart';
import 'package:scorenow_mobile/widgets/feedback_widgets.dart';

const _goals = [
  (
    id: 'improve_score',
    label: 'Improve my credit score',
    icon: Icons.trending_up_rounded,
  ),
  (
    id: 'fix_errors',
    label: 'Fix errors on my report',
    icon: Icons.rule_rounded,
  ),
  (
    id: 'loan_ready',
    label: 'Get loan-ready',
    icon: Icons.account_balance_rounded,
  ),
  (
    id: 'other',
    label: 'Something else',
    icon: Icons.chat_bubble_outline_rounded,
  ),
];

const _times = [
  (id: 'morning', label: 'Morning', hint: '9 am – 12 pm'),
  (id: 'afternoon', label: 'Afternoon', hint: '12 – 4 pm'),
  (id: 'evening', label: 'Evening', hint: '4 – 8 pm'),
  (id: 'anytime', label: 'Any time', hint: 'Whenever free'),
];

// Customer-facing progress, mapped by the API from the agent's lead status.
const _statusSteps = ['requested', 'contacted', 'in_progress', 'completed'];
const _statusLabels = {
  'requested': 'Requested',
  'contacted': 'Expert contacted you',
  'in_progress': 'Plan in progress',
  'completed': 'Completed',
  'closed': 'Closed',
};

class _BuildRequest {
  _BuildRequest(Map<String, dynamic> json)
    : goalLabel = json['goalLabel'] as String? ?? '',
      timeLabel = json['preferredTimeLabel'] as String? ?? '',
      note = json['note'] as String?,
      status = json['status'] as String? ?? 'requested',
      createdAt = json['createdAt'] as String? ?? '';

  final String goalLabel;
  final String timeLabel;
  final String? note;
  final String status;
  final String createdAt;

  bool get open => status != 'completed' && status != 'closed';
}

// "Build Score": the customer asks for expert help and a Scorenow agent picks it up from the CRM.
class BuildScoreScreen extends StatefulWidget {
  const BuildScoreScreen({super.key});

  @override
  State<BuildScoreScreen> createState() => _BuildScoreScreenState();
}

class _BuildScoreScreenState extends State<BuildScoreScreen> {
  final _note = TextEditingController();
  String? _goal;
  String _time = 'anytime';
  bool _loading = true;
  bool _sending = false;
  String _error = '';
  List<_BuildRequest> _requests = const [];

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_loading && _requests.isEmpty && _error.isEmpty) _load();
  }

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  String? get _token => AppScope.of(context).auth.customer?.token;

  Future<void> _load() async {
    final services = AppScope.of(context);
    try {
      final data = await services.api.request(
        'GET',
        '/api/score-building/requests',
        token: _token,
      );
      final list = (data['requests'] as List? ?? const [])
          .map((item) => _BuildRequest(item as Map<String, dynamic>))
          .toList();
      if (mounted) setState(() => _requests = list);
    } catch (caught) {
      if (mounted) setState(() => _error = caught.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _submit() async {
    if (_goal == null) {
      setState(() => _error = 'Choose what you would like help with.');
      return;
    }
    setState(() {
      _sending = true;
      _error = '';
    });
    final services = AppScope.of(context);
    final messenger = ScaffoldMessenger.of(context);
    try {
      final data = await services.api.request(
        'POST',
        '/api/score-building/requests',
        token: _token,
        body: {
          'goal': _goal,
          'preferredTime': _time,
          'note': _note.text.trim(),
        },
      );
      _note.clear();
      _goal = null;
      messenger.showSnackBar(
        SnackBar(
          content: Text(
            data['message'] as String? ??
                'Request received. Our credit expert will call you soon.',
          ),
        ),
      );
      await _load();
    } on ApiException catch (caught) {
      if (mounted) setState(() => _error = caught.message);
    } catch (_) {
      if (mounted) {
        setState(() => _error = 'Unable to send your request. Try again.');
      }
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final open = _requests.where((r) => r.open).toList();
    return AppScreen(
      onRefresh: _load,
      header: const ScreenHeader(
        title: 'Build Score',
        subtitle: 'A credit expert works with you to raise your score',
      ),
      children: [
        const _Intro(),
        const SizedBox(height: 12),
        const _LiveChatCard(),
        const SizedBox(height: 10),
        Align(
          alignment: Alignment.centerLeft,
          child: TextButton.icon(
            onPressed: () => context.push('/my-requests'),
            icon: const Icon(Icons.track_changes_rounded, size: 18),
            label: const Text('Track all my requests'),
          ),
        ),
        const SizedBox(height: 20),
        if (_loading)
          const Padding(
            padding: EdgeInsets.all(24),
            child: Center(child: CircularProgressIndicator()),
          )
        else if (open.isNotEmpty)
          _OpenRequest(request: open.first)
        else
          _form(),
        const SizedBox(height: 24),
        const HomeSectionTitle(
          title: 'How it works',
          subtitle: 'From request to a better score',
        ),
        const _HowItWorks(),
        if (_requests.where((r) => !r.open).isNotEmpty) ...[
          const SizedBox(height: 24),
          const HomeSectionTitle(title: 'Past requests'),
          for (final r in _requests.where((r) => !r.open))
            _PastRequest(request: r),
        ],
        const SizedBox(height: 16),
        const _WhatsAppCard(),
      ],
    );
  }

  Widget _form() {
    return Container(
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
          const Text(
            'What would you like help with?',
            style: TextStyle(
              color: AppColors.navy,
              fontSize: 15,
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 10),
          for (final goal in _goals)
            Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: _ChoiceTile(
                icon: goal.icon,
                label: goal.label,
                selected: _goal == goal.id,
                onTap: () => setState(() {
                  _goal = goal.id;
                  _error = '';
                }),
              ),
            ),
          const SizedBox(height: 8),
          const Text(
            'When should we call you?',
            style: TextStyle(
              color: AppColors.navy,
              fontSize: 15,
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 10),
          GridView.count(
            crossAxisCount: 2,
            shrinkWrap: true,
            padding: EdgeInsets.zero,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 8,
            crossAxisSpacing: 8,
            childAspectRatio: 2.8,
            children: [
              for (final time in _times)
                _TimeChip(
                  label: time.label,
                  hint: time.hint,
                  selected: _time == time.id,
                  onTap: () => setState(() => _time = time.id),
                ),
            ],
          ),
          const SizedBox(height: 14),
          AppField(
            label: 'Anything we should know? (optional)',
            controller: _note,
            hint: 'E.g. a loan was closed but still shows as open',
            multiline: true,
            maxLength: 500,
          ),
          if (_error.isNotEmpty) ...[
            const SizedBox(height: 8),
            ErrorBanner(message: _error),
          ],
          const SizedBox(height: 8),
          AppButton(
            label: _sending ? 'Sending…' : 'Request a call from an expert',
            loading: _sending,
            onPressed: _sending ? null : _submit,
          ),
          const SizedBox(height: 8),
          const Text(
            'An expert from our team will call you on your registered number.',
            textAlign: TextAlign.center,
            style: TextStyle(color: AppColors.muted, fontSize: 12),
          ),
        ],
      ),
    );
  }
}

class _Intro extends StatelessWidget {
  const _Intro();

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [AppColors.blue, AppColors.blueBright],
        ),
        borderRadius: BorderRadius.circular(22),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Talk to a credit expert',
                  style: TextStyle(
                    fontFamily: AppDesign.headingFont,
                    color: Colors.white,
                    fontSize: 20,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                SizedBox(height: 6),
                Text(
                  'Tell us your goal. Our expert calls you, reviews your report and builds a step-by-step plan.',
                  style: TextStyle(
                    color: Color(0xFFD7EAFF),
                    fontSize: 13,
                    height: 1.4,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          Image.asset(
            'assets/icons-3d/image-7e7a446b84557e61.png',
            width: 84,
            height: 84,
          ),
        ],
      ),
    );
  }
}

class _LiveChatCard extends StatelessWidget {
  const _LiveChatCard();

  @override
  Widget build(BuildContext context) {
    return InkWell(
      borderRadius: BorderRadius.circular(AppRadius.lg),
      onTap: () => context.push('/expert-chat'),
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(AppRadius.lg),
          border: Border.all(color: AppColors.blue, width: 1.4),
          boxShadow: AppShadow.card,
        ),
        child: Row(
          children: [
            Stack(
              children: [
                Container(
                  width: 46,
                  height: 46,
                  decoration: const BoxDecoration(
                    color: AppColors.sky,
                    shape: BoxShape.circle,
                  ),
                  child: Icon(Icons.forum_rounded, color: AppColors.blue),
                ),
                Positioned(
                  right: 1,
                  top: 1,
                  child: Container(
                    width: 12,
                    height: 12,
                    decoration: BoxDecoration(
                      color: AppColors.green,
                      shape: BoxShape.circle,
                      border: Border.all(color: Colors.white, width: 2),
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(width: 12),
            const Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Chat live with an expert',
                    style: TextStyle(
                      color: AppColors.navy,
                      fontSize: 15,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  SizedBox(height: 2),
                  Text(
                    'Ask anything about your score or report. Our team replies here.',
                    style: TextStyle(color: AppColors.muted, fontSize: 12),
                  ),
                ],
              ),
            ),
            Icon(Icons.chevron_right_rounded, color: AppColors.blue),
          ],
        ),
      ),
    );
  }
}

class _ChoiceTile extends StatelessWidget {
  const _ChoiceTile({
    required this.icon,
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      borderRadius: BorderRadius.circular(12),
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 180),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        decoration: BoxDecoration(
          color: selected ? AppColors.sky : Colors.white,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(
            color: selected ? AppColors.blue : AppColors.line,
            width: selected ? 1.6 : 1,
          ),
        ),
        child: Row(
          children: [
            Icon(icon, color: AppColors.blue, size: 20),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                label,
                style: const TextStyle(
                  color: AppColors.navy,
                  fontSize: 14,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
            Icon(
              selected
                  ? Icons.radio_button_checked_rounded
                  : Icons.radio_button_off_rounded,
              color: selected ? AppColors.blue : AppColors.placeholder,
              size: 20,
            ),
          ],
        ),
      ),
    );
  }
}

class _TimeChip extends StatelessWidget {
  const _TimeChip({
    required this.label,
    required this.hint,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final String hint;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      borderRadius: BorderRadius.circular(12),
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 180),
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: selected ? AppColors.blue : Colors.white,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: selected ? AppColors.blue : AppColors.line),
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Text(
              label,
              style: TextStyle(
                color: selected ? Colors.white : AppColors.navy,
                fontSize: 13,
                fontWeight: FontWeight.w800,
              ),
            ),
            Text(
              hint,
              style: TextStyle(
                color: selected ? const Color(0xFFD7EAFF) : AppColors.muted,
                fontSize: 11,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _OpenRequest extends StatelessWidget {
  const _OpenRequest({required this.request});

  final _BuildRequest request;

  @override
  Widget build(BuildContext context) {
    final current = _statusSteps.indexOf(request.status).clamp(0, 3);
    return Container(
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
                padding: const EdgeInsets.symmetric(
                  horizontal: 10,
                  vertical: 4,
                ),
                decoration: BoxDecoration(
                  color: AppColors.sky,
                  borderRadius: BorderRadius.circular(AppRadius.pill),
                ),
                child: Text(
                  'YOUR REQUEST',
                  style: TextStyle(
                    color: AppColors.blue,
                    fontSize: 10.5,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 0.6,
                  ),
                ),
              ),
              const Spacer(),
              Text(
                formatReportDate(request.createdAt),
                style: const TextStyle(color: AppColors.muted, fontSize: 12),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Text(
            request.goalLabel,
            style: const TextStyle(
              color: AppColors.navy,
              fontSize: 17,
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            'Preferred call time: ${request.timeLabel}',
            style: const TextStyle(color: AppColors.muted, fontSize: 12.5),
          ),
          const SizedBox(height: 16),
          for (var i = 0; i < _statusSteps.length; i++)
            _StatusStep(
              label: _statusLabels[_statusSteps[i]]!,
              done: i < current,
              current: i == current,
              last: i == _statusSteps.length - 1,
            ),
          const SizedBox(height: 14),
          AppButton(
            label: 'Chat with your expert',
            variant: AppButtonVariant.outline,
            onPressed: () => context.push('/expert-chat'),
          ),
        ],
      ),
    );
  }
}

class _StatusStep extends StatelessWidget {
  const _StatusStep({
    required this.label,
    required this.done,
    required this.current,
    required this.last,
  });

  final String label;
  final bool done;
  final bool current;
  final bool last;

  @override
  Widget build(BuildContext context) {
    final color = done || current ? AppColors.green : AppColors.placeholder;
    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Column(
            children: [
              Container(
                width: 22,
                height: 22,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: done ? color : Colors.white,
                  border: Border.all(color: color, width: 2),
                ),
                child: done
                    ? const Icon(Icons.check, size: 14, color: Colors.white)
                    : current
                    ? Center(
                        child: Container(
                          width: 8,
                          height: 8,
                          decoration: BoxDecoration(
                            color: color,
                            shape: BoxShape.circle,
                          ),
                        ),
                      )
                    : null,
              ),
              if (!last)
                Expanded(
                  child: Container(
                    width: 2,
                    margin: const EdgeInsets.symmetric(vertical: 2),
                    color: done ? AppColors.green : AppColors.line,
                  ),
                ),
            ],
          ),
          const SizedBox(width: 12),
          Padding(
            padding: EdgeInsets.only(top: 2, bottom: last ? 0 : 16),
            child: Text(
              label,
              style: TextStyle(
                color: done || current ? AppColors.navy : AppColors.muted,
                fontSize: 14,
                fontWeight: current ? FontWeight.w800 : FontWeight.w600,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _HowItWorks extends StatelessWidget {
  const _HowItWorks();

  static const _steps = [
    (
      Icons.send_rounded,
      'Send your request',
      'Pick your goal and a time that suits you.',
    ),
    (
      Icons.phone_in_talk_rounded,
      'Expert calls you',
      'We review your credit report together.',
    ),
    (
      Icons.checklist_rounded,
      'Get your plan',
      'Clear steps: payments, disputes, credit usage.',
    ),
    (
      Icons.trending_up_rounded,
      'Track progress',
      'Follow updates here until it’s done.',
    ),
  ];

  @override
  Widget build(BuildContext context) {
    return GridView.count(
      crossAxisCount: 2,
      shrinkWrap: true,
      padding: EdgeInsets.zero,
      physics: const NeverScrollableScrollPhysics(),
      mainAxisSpacing: 10,
      crossAxisSpacing: 10,
      childAspectRatio: 1.15,
      children: [
        for (final (i, step) in _steps.indexed)
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(AppRadius.md),
              border: Border.all(color: AppColors.cardBorder),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Container(
                      width: 34,
                      height: 34,
                      decoration: const BoxDecoration(
                        color: AppColors.sky,
                        shape: BoxShape.circle,
                      ),
                      child: Icon(step.$1, color: AppColors.blue, size: 18),
                    ),
                    const Spacer(),
                    Text(
                      '0${i + 1}',
                      style: TextStyle(
                        fontFamily: AppDesign.headingFont,
                        color: AppColors.line,
                        fontSize: 22,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ],
                ),
                const Spacer(),
                Text(
                  step.$2,
                  style: const TextStyle(
                    color: AppColors.navy,
                    fontSize: 13.5,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  step.$3,
                  style: const TextStyle(
                    color: AppColors.muted,
                    fontSize: 11.5,
                    height: 1.3,
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }
}

class _PastRequest extends StatelessWidget {
  const _PastRequest({required this.request});

  final _BuildRequest request;

  @override
  Widget build(BuildContext context) {
    final done = request.status == 'completed';
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(AppRadius.md),
        border: Border.all(color: AppColors.cardBorder),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  request.goalLabel,
                  style: const TextStyle(
                    color: AppColors.navy,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                Text(
                  formatReportDate(request.createdAt),
                  style: const TextStyle(color: AppColors.muted, fontSize: 12),
                ),
              ],
            ),
          ),
          Text(
            _statusLabels[request.status] ?? request.status,
            style: TextStyle(
              color: done ? AppColors.green : AppColors.muted,
              fontSize: 12.5,
              fontWeight: FontWeight.w800,
            ),
          ),
        ],
      ),
    );
  }
}

class _WhatsAppCard extends StatelessWidget {
  const _WhatsAppCard();

  @override
  Widget build(BuildContext context) {
    return InkWell(
      borderRadius: BorderRadius.circular(AppRadius.md),
      onTap: () => launchUrl(
        AppContact.whatsappUri(
          'Hello Scorenow, I would like help building my credit score.',
        ),
        mode: LaunchMode.externalApplication,
      ),
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: const Color(0xFFE9F9F0),
          borderRadius: BorderRadius.circular(AppRadius.md),
          border: Border.all(color: const Color(0xFFBFEBD3)),
        ),
        child: const Row(
          children: [
            Icon(Icons.chat_rounded, color: Color(0xFF1FA855)),
            SizedBox(width: 10),
            Expanded(
              child: Text(
                'Prefer chatting? Message us on WhatsApp',
                style: TextStyle(
                  color: AppColors.navy,
                  fontSize: 13.5,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
            Icon(Icons.chevron_right_rounded, color: AppColors.muted),
          ],
        ),
      ),
    );
  }
}
