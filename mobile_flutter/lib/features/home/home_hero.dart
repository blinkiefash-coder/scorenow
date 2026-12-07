import 'dart:math' as math;

import 'package:flutter/material.dart' hide Text;
import 'package:scorenow_mobile/core/app_text.dart';
import 'package:go_router/go_router.dart';
import 'package:scorenow_mobile/core/theme.dart';
import 'package:scorenow_mobile/features/credit_score/score_change.dart';
import 'package:scorenow_mobile/models/report.dart';
import 'package:scorenow_mobile/widgets/bureau_logo.dart';
import 'package:scorenow_mobile/widgets/score_gauge.dart';

const _bureauShort = {
  BureauId.cibil: 'CIBIL',
  BureauId.experian: 'Experian',
  BureauId.equifax: 'Equifax',
  BureauId.crif: 'CRIF',
};

String _icon(String id) => 'assets/icons-3d/image-$id.png';

// Top of home in the website's style: white header, greeting, and one bold royal-blue score card.
class HomeHero extends StatelessWidget {
  const HomeHero({
    super.key,
    required this.firstName,
    required this.initials,
    required this.topInset,
    required this.alerts,
    required this.report,
    required this.completed,
    required this.reportDate,
    required this.needsProfile,
    required this.onSelectBureau,
    this.change,
  });

  final String firstName;
  final String initials;
  final double topInset;
  final int alerts;
  final BureauReport? report;
  final List<BureauReport> completed;
  final String? reportDate;
  final bool needsProfile;
  final ValueChanged<BureauId> onSelectBureau;
  final ScoreChange? change;

  static String _greeting() {
    final hour = DateTime.now().hour;
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _header(context),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 18, 16, 0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                '${_greeting()}, $firstName 👋',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontFamily: AppDesign.headingFont,
                  color: AppColors.navy,
                  fontSize: 22,
                  fontWeight: FontWeight.w800,
                  letterSpacing: -0.3,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                report?.creditScore != null
                    ? 'Here is your latest credit health.'
                    : 'Let’s start by checking where your credit stands.',
                style: const TextStyle(color: AppColors.muted, fontSize: 14),
              ),
              const SizedBox(height: 16),
              _ScoreCard(
                child: report?.creditScore != null
                    ? _scoreView(context, report!)
                    : _getScoreView(context),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _header(BuildContext context) {
    return Container(
      padding: EdgeInsets.fromLTRB(16, topInset + 8, 12, 10),
      decoration: const BoxDecoration(
        color: Colors.white,
        border: Border(bottom: BorderSide(color: AppColors.line)),
      ),
      child: Row(
        children: [
          Image.asset(
            'assets/brand/scorenow-logo-2026-transparent.png',
            height: 38,
            fit: BoxFit.contain,
          ),
          const Spacer(),
          _HeaderIcon(
            icon: Icons.headset_mic_outlined,
            label: 'Help and support',
            onTap: () => context.push('/support'),
          ),
          const SizedBox(width: 8),
          _HeaderIcon(
            icon: Icons.notifications_none_rounded,
            label: alerts > 0
                ? 'Notifications, $alerts need attention'
                : 'Notifications',
            badge: alerts,
            onTap: () => context.push('/notifications'),
          ),
          const SizedBox(width: 8),
          Semantics(
            button: true,
            label: 'Your profile',
            child: InkWell(
              customBorder: const CircleBorder(),
              onTap: () => context.go('/profile'),
              child: Container(
                width: 40,
                height: 40,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: AppColors.blue,
                ),
                child: Text(
                  initials,
                  style: const TextStyle(
                    color: Colors.white,
                    fontWeight: FontWeight.w800,
                    fontSize: 14,
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _scoreView(BuildContext context, BureauReport report) {
    final score = report.creditScore!;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const _Kicker(label: 'Your credit score'),
        const SizedBox(height: 6),
        Center(
          child: ScoreGauge(
            key: ValueKey(report.requestId),
            score: score,
            band: report.scoreBand,
            dark: true,
            size: 210,
          ),
        ),
        const SizedBox(height: 10),
        if (change != null) ...[
          Center(child: ScoreChangeChip(change: change!, dark: true)),
          const SizedBox(height: 8),
        ],
        Text(
          [
            report.bureau.displayName,
            if (reportDate != null) 'Updated $reportDate',
          ].join(' • '),
          textAlign: TextAlign.center,
          style: const TextStyle(color: Color(0xFFCFE3FF), fontSize: 12.5),
        ),
        const SizedBox(height: 12),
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
                onTap: () => onSelectBureau(bureau),
              ),
          ],
        ),
        const SizedBox(height: 16),
        _WhiteButton(
          label: 'See score details',
          onTap: () => context.go('/credit-score'),
        ),
      ],
    );
  }

  Widget _getScoreView(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _Kicker(label: 'Your credit score'),
                  SizedBox(height: 10),
                  Text(
                    'Not checked yet',
                    style: TextStyle(
                      fontFamily: AppDesign.headingFont,
                      color: Colors.white,
                      fontSize: 21,
                      fontWeight: FontWeight.w800,
                      height: 1.15,
                      letterSpacing: -0.3,
                    ),
                  ),
                  SizedBox(height: 6),
                  Text(
                    'See where you stand with all 4 credit bureaus in one place.',
                    style: TextStyle(
                      color: Color(0xFFD7EAFF),
                      fontSize: 13.5,
                      height: 1.4,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 10),
            const _LockedGauge(),
          ],
        ),
        const SizedBox(height: 16),
        Row(
          children: [
            for (final bureau in const [
              BureauId.cibil,
              BureauId.experian,
              BureauId.equifax,
              BureauId.crif,
            ])
              Expanded(
                child: Container(
                  height: 30,
                  margin: EdgeInsets.only(
                    right: bureau == BureauId.crif ? 0 : 6,
                  ),
                  padding: const EdgeInsets.symmetric(
                    horizontal: 6,
                    vertical: 6,
                  ),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: BureauLogo(bureau: bureau),
                ),
              ),
          ],
        ),
        const SizedBox(height: 16),
        _WhiteButton(
          label: needsProfile ? 'Get my credit score' : 'Fetch my report',
          onTap: () =>
              context.push(needsProfile ? '/profile-setup' : '/reports'),
        ),
        const SizedBox(height: 14),
        const Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            _TrustBit(
              icon: Icons.check_circle_rounded,
              label: 'No score impact',
            ),
            _TrustBit(icon: Icons.check_circle_rounded, label: 'All 4 bureaus'),
            _TrustBit(icon: Icons.check_circle_rounded, label: '100% secure'),
          ],
        ),
      ],
    );
  }
}

// Royal-blue panel matching the web's dark assessment section.
class _ScoreCard extends StatelessWidget {
  const _ScoreCard({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Container(
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: AppDesign.scoreCardGradient,
        ),
        borderRadius: BorderRadius.circular(22),
        boxShadow: const [
          BoxShadow(
            color: Color(0x4008358A),
            blurRadius: 26,
            offset: Offset(0, 12),
          ),
        ],
      ),
      child: Stack(
        children: [
          Positioned(
            right: -60,
            top: -60,
            child: Container(
              width: 180,
              height: 180,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                border: Border.all(color: const Color(0x26FFFFFF), width: 2),
              ),
            ),
          ),
          Positioned(
            left: -40,
            bottom: -70,
            child: Container(
              width: 160,
              height: 160,
              decoration: const BoxDecoration(
                shape: BoxShape.circle,
                color: Color(0x14FFFFFF),
              ),
            ),
          ),
          Padding(padding: const EdgeInsets.all(18), child: child),
        ],
      ),
    );
  }
}

class _Kicker extends StatelessWidget {
  const _Kicker({required this.label});

  final String label;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(width: 16, height: 2, color: const Color(0xFFB8DCFF)),
        const SizedBox(width: 6),
        Text(
          label.toUpperCase(),
          style: const TextStyle(
            color: Color(0xFFB8DCFF),
            fontSize: 11,
            fontWeight: FontWeight.w800,
            letterSpacing: 0.8,
          ),
        ),
      ],
    );
  }
}

class _TrustBit extends StatelessWidget {
  const _TrustBit({required this.icon, required this.label});

  final IconData icon;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 14, color: AppColors.mint),
        const SizedBox(width: 4),
        Text(
          label,
          style: const TextStyle(
            color: Color(0xFFEAF5FF),
            fontSize: 11.5,
            fontWeight: FontWeight.w700,
          ),
        ),
      ],
    );
  }
}

class _HeaderIcon extends StatelessWidget {
  const _HeaderIcon({
    required this.icon,
    required this.label,
    required this.onTap,
    this.badge = 0,
  });

  final IconData icon;
  final String label;
  final VoidCallback onTap;
  final int badge;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: label,
      child: Material(
        color: AppColors.sky,
        shape: const CircleBorder(),
        child: InkWell(
          customBorder: const CircleBorder(),
          onTap: onTap,
          child: SizedBox(
            width: 40,
            height: 40,
            child: Stack(
              clipBehavior: Clip.none,
              alignment: Alignment.center,
              children: [
                Icon(icon, size: 20, color: AppColors.blue),
                if (badge > 0)
                  Positioned(
                    top: 3,
                    right: 3,
                    child: Container(
                      width: 16,
                      height: 16,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: AppColors.red,
                        shape: BoxShape.circle,
                        border: Border.all(color: Colors.white, width: 1.5),
                      ),
                      child: Text(
                        badge > 9 ? '9+' : '$badge',
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 8,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

// White button on blue, like the web's `.button-light`.
class _WhiteButton extends StatelessWidget {
  const _WhiteButton({required this.label, required this.onTap});

  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.white,
      borderRadius: BorderRadius.circular(12),
      child: InkWell(
        borderRadius: BorderRadius.circular(12),
        onTap: onTap,
        child: SizedBox(
          height: 50,
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Text(
                label,
                style: TextStyle(
                  color: AppColors.blue,
                  fontSize: 15,
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(width: 8),
              Icon(
                Icons.arrow_forward_rounded,
                size: 19,
                color: AppColors.blue,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// A dimmed 300–900 gauge with a needle sweeping back and forth and a lock in the middle.
class _LockedGauge extends StatefulWidget {
  const _LockedGauge();

  @override
  State<_LockedGauge> createState() => _LockedGaugeState();
}

class _LockedGaugeState extends State<_LockedGauge>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 2400),
  )..repeat(reverse: true);

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: 112,
      height: 100,
      child: AnimatedBuilder(
        animation: _controller,
        builder: (context, _) => CustomPaint(
          painter: _LockedGaugePainter(
            Curves.easeInOutCubic.transform(_controller.value),
          ),
          child: Padding(
            padding: EdgeInsets.only(top: 30),
            child: Column(
              children: [
                Icon(Icons.lock_rounded, color: Colors.white, size: 22),
                SizedBox(height: 2),
                Text(
                  '???',
                  style: TextStyle(
                    fontFamily: AppDesign.headingFont,
                    color: Colors.white,
                    fontSize: 18,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 2,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _LockedGaugePainter extends CustomPainter {
  _LockedGaugePainter(this.t);

  final double t;

  static const _start = math.pi * 0.8;
  static const _sweep = math.pi * 1.4;

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.width / 2);
    final radius = size.width / 2 - 8;
    final rect = Rect.fromCircle(center: center, radius: radius);
    canvas.drawArc(
      rect,
      _start,
      _sweep,
      false,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 9
        ..strokeCap = StrokeCap.round
        ..shader = SweepGradient(
          startAngle: 0,
          endAngle: _sweep,
          colors: [
            AppColors.scorePoor.withValues(alpha: 0.55),
            AppColors.scoreAverage.withValues(alpha: 0.55),
            AppColors.gold.withValues(alpha: 0.55),
            AppColors.green.withValues(alpha: 0.55),
          ],
          transform: const GradientRotation(_start),
        ).createShader(rect),
    );
    // Round cap reaches behind the gradient start, so repaint that end in red.
    canvas.drawCircle(
      center + Offset(math.cos(_start), math.sin(_start)) * radius,
      4.5,
      Paint()..color = AppColors.scorePoor.withValues(alpha: 0.55),
    );
    final angle = _start + _sweep * (0.15 + 0.7 * t);
    final tip = center + Offset(math.cos(angle), math.sin(angle)) * radius;
    canvas.drawCircle(
      tip,
      9,
      Paint()
        ..color = Colors.white.withValues(alpha: 0.35)
        ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 4),
    );
    canvas.drawCircle(tip, 5.5, Paint()..color = Colors.white);
  }

  @override
  bool shouldRepaint(_LockedGaugePainter old) => old.t != t;
}

// White card with the most-used shortcuts.
class HomeQuickActions extends StatelessWidget {
  const HomeQuickActions({super.key, required this.actions});

  final List<({String icon, String label, VoidCallback onTap})> actions;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 6),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(22),
        boxShadow: const [
          BoxShadow(
            color: Color(0x2217315F),
            blurRadius: 24,
            offset: Offset(0, 10),
          ),
        ],
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          for (final action in actions)
            Expanded(
              child: InkWell(
                borderRadius: BorderRadius.circular(14),
                onTap: action.onTap,
                child: Padding(
                  padding: const EdgeInsets.symmetric(vertical: 4),
                  child: Column(
                    children: [
                      Container(
                        width: 50,
                        height: 50,
                        padding: const EdgeInsets.all(7),
                        decoration: BoxDecoration(
                          color: AppColors.sky,
                          borderRadius: BorderRadius.circular(16),
                        ),
                        child: Image.asset(_icon(action.icon)),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        action.label,
                        textAlign: TextAlign.center,
                        maxLines: 2,
                        style: const TextStyle(
                          color: AppColors.navy,
                          fontSize: 11.5,
                          fontWeight: FontWeight.w700,
                          height: 1.2,
                        ),
                      ),
                    ],
                  ),
                ),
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
            color: selected ? Colors.white : const Color(0x1FFFFFFF),
            borderRadius: BorderRadius.circular(AppRadius.pill),
            border: Border.all(
              color: selected ? Colors.white : const Color(0x40FFFFFF),
            ),
          ),
          child: Text(
            label,
            style: TextStyle(
              color: selected ? AppColors.navy : Colors.white,
              fontSize: 12,
              fontWeight: FontWeight.w800,
            ),
          ),
        ),
      ),
    );
  }
}
