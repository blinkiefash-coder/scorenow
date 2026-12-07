import 'dart:async';

import 'package:flutter/material.dart' hide Text;
import 'package:scorenow_mobile/core/app_text.dart';
import 'package:go_router/go_router.dart';
import 'package:scorenow_mobile/core/theme.dart';
import 'package:scorenow_mobile/models/report.dart';

String _icon(String id) => 'assets/icons-3d/image-$id.png';

class HomeSectionTitle extends StatelessWidget {
  const HomeSectionTitle({
    super.key,
    required this.title,
    this.subtitle,
    this.action,
    this.onAction,
  });

  final String title;
  final String? subtitle;
  final String? action;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(
                    color: AppColors.navy,
                    fontSize: 17,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                if (subtitle != null)
                  Text(
                    subtitle!,
                    style: const TextStyle(
                      color: AppColors.muted,
                      fontSize: 12,
                    ),
                  ),
              ],
            ),
          ),
          if (action != null)
            TextButton(
              onPressed: onAction,
              style: TextButton.styleFrom(
                padding: EdgeInsets.zero,
                minimumSize: const Size(0, 32),
              ),
              child: Text(
                action!,
                style: TextStyle(
                  color: AppColors.blue,
                  fontSize: 13,
                  fontWeight: FontWeight.w800,
                ),
              ),
            ),
        ],
      ),
    );
  }
}

// GoodScore-style factor cards built from the selected bureau report.
class CreditFactorStrip extends StatelessWidget {
  const CreditFactorStrip({super.key, required this.report});

  final BureauReport report;

  @override
  Widget build(BuildContext context) {
    final factors = _factors(report);
    return SizedBox(
      height: 142,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        clipBehavior: Clip.none,
        itemCount: factors.length,
        separatorBuilder: (_, _) => const SizedBox(width: 10),
        itemBuilder: (context, i) => _FactorCard(factor: factors[i]),
      ),
    );
  }

  static List<_Factor> _factors(BureauReport report) {
    final reported = report.paymentMonths.fold<int>(
      0,
      (s, m) => s + m.reported,
    );
    final late = report.paymentMonths.fold<int>(0, (s, m) => s + m.late);
    final onTime = reported == 0 ? null : ((reported - late) / reported * 100);
    final overdue = report.overdueAccounts;
    final enquiries = report.enquiriesLast6Months;
    final active = report.activeAccounts;
    final total = report.totalAccounts;

    _Status rate(num? v, num good, num ok, {bool lowerIsBetter = false}) {
      if (v == null) return _Status.unknown;
      if (lowerIsBetter) {
        return v <= good
            ? _Status.good
            : (v <= ok ? _Status.average : _Status.poor);
      }
      return v >= good
          ? _Status.good
          : (v >= ok ? _Status.average : _Status.poor);
    }

    return [
      _Factor(
        'Payment history',
        onTime == null
            ? '—'
            : '${onTime.toStringAsFixed(onTime == 100 ? 0 : 1)}%',
        'On-time payments',
        'High impact',
        rate(onTime, 98, 90),
      ),
      _Factor(
        'Overdue accounts',
        overdue?.toString() ?? '—',
        overdue == 0 ? 'Nothing overdue' : 'Need attention',
        'High impact',
        rate(overdue, 0, 1, lowerIsBetter: true),
      ),
      _Factor(
        'Credit enquiries',
        enquiries?.toString() ?? '—',
        'In last 6 months',
        'Medium impact',
        rate(enquiries, 2, 5, lowerIsBetter: true),
      ),
      _Factor(
        'Active accounts',
        active == null ? '—' : '$active',
        total == null ? 'Open credit lines' : 'of $total total accounts',
        'Low impact',
        active == null ? _Status.unknown : _Status.good,
      ),
    ];
  }
}

enum _Status {
  good('Excellent', AppColors.green),
  average('Average', AppColors.scoreAverage),
  poor('Needs work', AppColors.red),
  unknown('No data', AppColors.muted);

  const _Status(this.label, this.color);

  final String label;
  final Color color;
}

class _Factor {
  const _Factor(this.title, this.value, this.caption, this.impact, this.status);

  final String title;
  final String value;
  final String caption;
  final String impact;
  final _Status status;
}

class _FactorCard extends StatelessWidget {
  const _FactorCard({required this.factor});

  final _Factor factor;

  @override
  Widget build(BuildContext context) {
    final color = factor.status.color;
    return Container(
      width: 158,
      padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(AppRadius.md),
        border: Border.all(color: AppColors.cardBorder),
        boxShadow: AppShadow.card,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            factor.impact.toUpperCase(),
            style: const TextStyle(
              color: AppColors.muted,
              fontSize: 9.5,
              fontWeight: FontWeight.w800,
              letterSpacing: 0.6,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            factor.title,
            style: const TextStyle(
              color: AppColors.navy,
              fontSize: 13,
              fontWeight: FontWeight.w800,
            ),
          ),
          const Spacer(),
          Text(
            factor.value,
            style: TextStyle(
              fontFamily: AppDesign.headingFont,
              color: AppColors.navy,
              fontSize: 22,
              fontWeight: FontWeight.w800,
            ),
          ),
          Text(
            factor.caption,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(color: AppColors.muted, fontSize: 11),
          ),
          const SizedBox(height: 6),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
            decoration: BoxDecoration(
              color: color.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(AppRadius.pill),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: 6,
                  height: 6,
                  decoration: BoxDecoration(
                    color: color,
                    shape: BoxShape.circle,
                  ),
                ),
                const SizedBox(width: 5),
                Text(
                  factor.status.label,
                  style: TextStyle(
                    color: color,
                    fontSize: 10.5,
                    fontWeight: FontWeight.w800,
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

typedef ProductTile = ({
  String icon,
  String label,
  String? tag,
  VoidCallback onTap,
});

// Paisabazaar-style titled card of 3D icon tiles ("Loans & Cards", "Grow your money", ...).
class ProductSection extends StatelessWidget {
  const ProductSection({
    super.key,
    required this.title,
    required this.items,
    this.accentColor,
  });

  final String title;
  final List<ProductTile> items;
  final Color? accentColor;

  Color get accent => accentColor ?? AppColors.blue;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.fromLTRB(6, 14, 6, 6),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(AppRadius.lg),
        border: Border.all(color: AppColors.cardBorder),
        boxShadow: AppShadow.card,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 10),
            child: Row(
              children: [
                Container(
                  width: 4,
                  height: 18,
                  decoration: BoxDecoration(
                    color: accent,
                    borderRadius: BorderRadius.circular(2),
                  ),
                ),
                const SizedBox(width: 8),
                Text(
                  title,
                  style: const TextStyle(
                    color: AppColors.navy,
                    fontSize: 15,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          GridView.count(
            crossAxisCount: 4,
            shrinkWrap: true,
            padding: EdgeInsets.zero,
            physics: const NeverScrollableScrollPhysics(),
            childAspectRatio: 0.82,
            children: [for (final item in items) _Tile(item: item)],
          ),
        ],
      ),
    );
  }
}

class _Tile extends StatelessWidget {
  const _Tile({required this.item});

  final ProductTile item;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      borderRadius: BorderRadius.circular(14),
      onTap: item.onTap,
      child: Column(
        children: [
          Stack(
            clipBehavior: Clip.none,
            children: [
              Container(
                width: 54,
                height: 54,
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  gradient: const LinearGradient(
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                    colors: [Color(0xFFF3F7FF), Color(0xFFE4EEFF)],
                  ),
                  borderRadius: BorderRadius.circular(17),
                ),
                child: Image.asset(_icon(item.icon)),
              ),
              if (item.tag != null)
                Positioned(
                  top: -6,
                  right: -10,
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 6,
                      vertical: 2,
                    ),
                    decoration: BoxDecoration(
                      color: AppColors.red,
                      borderRadius: BorderRadius.circular(6),
                    ),
                    child: Text(
                      item.tag!,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 8.5,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 6),
          Text(
            item.label,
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
    );
  }
}

// Auto-sliding offer banners with page dots.
class OfferCarousel extends StatefulWidget {
  const OfferCarousel({super.key});

  @override
  State<OfferCarousel> createState() => _OfferCarouselState();
}

class _OfferCarouselState extends State<OfferCarousel> {
  static const _slides = [
    (
      title: 'Fix errors on your report',
      text: 'Our experts help you raise disputes with banks and bureaus.',
      cta: 'Get help',
      icon: '323f6902b5183bba',
      colors: [Color(0xFF5B3FD6), Color(0xFF7C5CFF)],
      route: '/build-score',
    ),
    (
      title: 'Loans & cards for you',
      text: 'Compare offers matched to your credit profile.',
      cta: 'Explore',
      icon: '0b1794fb465020f2',
      colors: [Color(0xFF0E8A5F), Color(0xFF14BC78)],
      route: '/products',
    ),
    (
      title: 'Reach a 750+ score',
      text: 'Short, practical guides to improve your credit health.',
      cta: 'Start learning',
      icon: '88ec06fd2a7fc36c',
      colors: [Color(0xFF08358A), Color(0xFF1D5FD1)],
      route: '/guides',
    ),
  ];

  final _controller = PageController(viewportFraction: 0.92);
  Timer? _timer;
  int _page = 0;

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(const Duration(seconds: 4), (_) {
      if (!_controller.hasClients) return;
      final next = (_page + 1) % _slides.length;
      _controller.animateToPage(
        next,
        duration: const Duration(milliseconds: 450),
        curve: Curves.easeOutCubic,
      );
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        SizedBox(
          height: 164,
          child: PageView.builder(
            controller: _controller,
            padEnds: false,
            itemCount: _slides.length,
            onPageChanged: (page) => setState(() => _page = page),
            itemBuilder: (context, i) {
              final slide = _slides[i];
              return Padding(
                padding: const EdgeInsets.only(right: 10),
                child: InkWell(
                  borderRadius: BorderRadius.circular(AppRadius.lg),
                  onTap: () => slide.route == '/build-score'
                      ? context.go(slide.route)
                      : context.push(slide.route),
                  child: Container(
                    padding: const EdgeInsets.fromLTRB(16, 14, 8, 14),
                    decoration: BoxDecoration(
                      gradient: LinearGradient(colors: slide.colors),
                      borderRadius: BorderRadius.circular(AppRadius.lg),
                    ),
                    child: Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Text(
                                slide.title,
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 16,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                slide.text,
                                maxLines: 2,
                                style: const TextStyle(
                                  color: Color(0xE6FFFFFF),
                                  fontSize: 12,
                                  height: 1.35,
                                ),
                              ),
                              const SizedBox(height: 10),
                              Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 16,
                                  vertical: 8,
                                ),
                                decoration: BoxDecoration(
                                  color: Colors.white,
                                  borderRadius: BorderRadius.circular(
                                    AppRadius.pill,
                                  ),
                                  boxShadow: const [
                                    BoxShadow(
                                      color: Color(0x33000000),
                                      blurRadius: 8,
                                      offset: Offset(0, 3),
                                    ),
                                  ],
                                ),
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Text(
                                      slide.cta,
                                      style: TextStyle(
                                        color: slide.colors.first,
                                        fontSize: 13.5,
                                        fontWeight: FontWeight.w800,
                                      ),
                                    ),
                                    const SizedBox(width: 4),
                                    Icon(
                                      Icons.arrow_forward_rounded,
                                      size: 16,
                                      color: slide.colors.first,
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ),
                        Image.asset(_icon(slide.icon), width: 92, height: 92),
                      ],
                    ),
                  ),
                ),
              );
            },
          ),
        ),
        const SizedBox(height: 10),
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            for (var i = 0; i < _slides.length; i++)
              AnimatedContainer(
                duration: const Duration(milliseconds: 250),
                margin: const EdgeInsets.symmetric(horizontal: 3),
                width: i == _page ? 18 : 6,
                height: 6,
                decoration: BoxDecoration(
                  color: i == _page ? AppColors.blue : AppColors.line,
                  borderRadius: BorderRadius.circular(3),
                ),
              ),
          ],
        ),
      ],
    );
  }
}

class TrustFooter extends StatelessWidget {
  const TrustFooter({super.key});

  @override
  Widget build(BuildContext context) {
    return const Padding(
      padding: EdgeInsets.symmetric(vertical: 8),
      child: Column(
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(
                Icons.verified_user_rounded,
                size: 16,
                color: AppColors.green,
              ),
              SizedBox(width: 6),
              Text(
                'Your data is 100% safe & encrypted',
                style: TextStyle(
                  color: AppColors.navy,
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
          SizedBox(height: 4),
          Text(
            'Credit data from CIBIL • Experian • Equifax • CRIF',
            style: TextStyle(color: AppColors.muted, fontSize: 11),
          ),
        ],
      ),
    );
  }
}
