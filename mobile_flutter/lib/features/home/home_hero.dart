import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:scorenow_mobile/core/theme.dart';
import 'package:scorenow_mobile/models/report.dart';
import 'package:scorenow_mobile/widgets/score_gauge.dart';

const _bureauShort = {
  BureauId.cibil: 'CIBIL',
  BureauId.experian: 'Experian',
  BureauId.equifax: 'Equifax',
  BureauId.crif: 'CRIF',
};

String _icon(String id) => 'assets/icons-3d/image-$id.png';

// GoodScore-style curved hero: greeting, big score gauge (or a get-your-score call to action) and bureau switcher.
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

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: EdgeInsets.fromLTRB(18, topInset + 12, 18, 84),
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFF0B2F72), Color(0xFF0A3D9C), Color(0xFF1E5BC6)],
        ),
        borderRadius: BorderRadius.vertical(bottom: Radius.circular(30)),
      ),
      child: Stack(
        clipBehavior: Clip.none,
        children: [
          const Positioned(
            top: -40,
            right: -70,
            child: _Glow(size: 220, color: Color(0x334DA3FF)),
          ),
          const Positioned(
            bottom: -90,
            left: -80,
            child: _Glow(size: 220, color: Color(0x26F4B523)),
          ),
          Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              _topBar(context),
              const SizedBox(height: 18),
              if (report?.creditScore != null)
                _scoreView(context, report!)
              else
                _getScoreCta(context),
            ],
          ),
        ],
      ),
    );
  }

  Widget _topBar(BuildContext context) {
    return Row(
      children: [
        Container(
          width: 42,
          height: 42,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            gradient: const LinearGradient(
              colors: [AppColors.gold, Color(0xFFFFD66B)],
            ),
            border: Border.all(color: Colors.white, width: 2),
          ),
          child: Text(
            initials,
            style: const TextStyle(
              color: AppColors.navy,
              fontWeight: FontWeight.w900,
              fontSize: 14,
            ),
          ),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Hi, $firstName 👋',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 18,
                  fontWeight: FontWeight.w800,
                ),
              ),
              const Text(
                'Welcome back to Scorenow',
                style: TextStyle(color: Color(0xB3FFFFFF), fontSize: 12),
              ),
            ],
          ),
        ),
        _GlassIcon(
          icon: Icons.headset_mic_outlined,
          label: 'Help and support',
          onTap: () => context.push('/support'),
        ),
        const SizedBox(width: 8),
        _GlassIcon(
          icon: Icons.notifications_none_rounded,
          label: alerts > 0
              ? 'Notifications, $alerts need attention'
              : 'Notifications',
          badge: alerts,
          onTap: () => context.push('/notifications'),
        ),
      ],
    );
  }

  Widget _scoreView(BuildContext context, BureauReport report) {
    return Column(
      children: [
        Center(
          child: ScoreGauge(
            key: ValueKey(report.requestId),
            score: report.creditScore,
            band: report.scoreBand,
            dark: true,
            size: 230,
          ),
        ),
        const SizedBox(height: 4),
        Text(
          [
            'Powered by ${report.bureau.displayName}',
            if (reportDate != null) 'Updated $reportDate',
          ].join(' • '),
          textAlign: TextAlign.center,
          style: const TextStyle(color: Color(0xB3FFFFFF), fontSize: 12),
        ),
        const SizedBox(height: 14),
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
      ],
    );
  }

  Widget _getScoreCta(BuildContext context) {
    return Row(
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Know your credit score',
                style: TextStyle(
                  fontFamily: 'Sora',
                  color: Colors.white,
                  fontSize: 18,
                  fontWeight: FontWeight.w800,
                  height: 1.2,
                ),
              ),
              const Text(
                '& improve it',
                style: TextStyle(
                  fontFamily: 'Sora',
                  color: AppColors.gold,
                  fontSize: 24,
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: 6),
              const Text(
                'CIBIL, Experian, Equifax & CRIF in one place. No impact on your score.',
                style: TextStyle(
                  color: Color(0xD9FFFFFF),
                  fontSize: 12,
                  height: 1.4,
                ),
              ),
              const SizedBox(height: 14),
              _GoldButton(
                label: needsProfile ? 'Get my credit score' : 'Fetch my report',
                onTap: () =>
                    context.push(needsProfile ? '/profile-setup' : '/reports'),
              ),
            ],
          ),
        ),
        const SizedBox(width: 8),
        const _FloatingIcon(
          asset: 'assets/icons-3d/image-953d8caf7b33e789.png',
        ),
      ],
    );
  }
}

// White card that overlaps the bottom of the hero with the most-used shortcuts.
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

class _Glow extends StatelessWidget {
  const _Glow({required this.size, required this.color});

  final double size;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return IgnorePointer(
      child: Container(
        width: size,
        height: size,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          gradient: RadialGradient(colors: [color, color.withValues(alpha: 0)]),
        ),
      ),
    );
  }
}

class _GlassIcon extends StatelessWidget {
  const _GlassIcon({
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
        color: const Color(0x26FFFFFF),
        shape: const CircleBorder(side: BorderSide(color: Color(0x33FFFFFF))),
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
                Icon(icon, size: 20, color: Colors.white),
                if (badge > 0)
                  Positioned(
                    top: 4,
                    right: 4,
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

class _GoldButton extends StatelessWidget {
  const _GoldButton({required this.label, required this.onTap});

  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.transparent,
      child: Ink(
        decoration: BoxDecoration(
          gradient: const LinearGradient(
            colors: [AppColors.gold, Color(0xFFFFD66B)],
          ),
          borderRadius: BorderRadius.circular(AppRadius.pill),
          boxShadow: const [
            BoxShadow(
              color: Color(0x55F4B523),
              blurRadius: 14,
              offset: Offset(0, 6),
            ),
          ],
        ),
        child: InkWell(
          borderRadius: BorderRadius.circular(AppRadius.pill),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 11),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  label,
                  style: const TextStyle(
                    color: AppColors.navy,
                    fontSize: 14,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(width: 6),
                const Icon(
                  Icons.arrow_forward_rounded,
                  size: 18,
                  color: AppColors.navy,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

// A 3D illustration that gently bobs up and down.
class _FloatingIcon extends StatefulWidget {
  const _FloatingIcon({required this.asset});

  final String asset;

  @override
  State<_FloatingIcon> createState() => _FloatingIconState();
}

class _FloatingIconState extends State<_FloatingIcon>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: const Duration(seconds: 3),
  )..repeat();

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _controller,
      builder: (context, child) => Transform.translate(
        offset: Offset(0, 6 * math.sin(_controller.value * 2 * math.pi)),
        child: child,
      ),
      child: Image.asset(widget.asset, width: 96, height: 96),
    );
  }
}
