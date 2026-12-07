import 'dart:async';

import 'package:scorenow_mobile/core/remote_config.dart';
import 'package:flutter/material.dart' hide Text;
import 'package:scorenow_mobile/core/app_text.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:scorenow_mobile/core/content/credit_guides.dart';
import 'package:scorenow_mobile/core/content/learn_content.dart';
import 'package:scorenow_mobile/core/theme.dart';
import 'package:scorenow_mobile/features/guides/guide_icon.dart';
import 'package:scorenow_mobile/features/guides/video_player_page.dart';

// Personal progress through the Scorenow flow, ticking off steps already done.
class CreditJourney extends StatelessWidget {
  const CreditJourney({
    super.key,
    required this.profileDone,
    required this.reportDone,
  });

  final bool profileDone;
  final bool reportDone;

  @override
  Widget build(BuildContext context) {
    final steps = [
      (
        icon: Icons.badge_outlined,
        title: 'Complete profile',
        text: 'PAN, date of birth and address',
        done: profileDone,
        route: '/profile-setup',
      ),
      (
        icon: Icons.description_outlined,
        title: 'Get your report',
        text: 'From all 4 credit bureaus',
        done: reportDone,
        route: '/reports',
      ),
      (
        icon: Icons.build_circle_outlined,
        title: 'Fix what hurts',
        text: 'Experts help dispute errors',
        done: false,
        route: '/support',
      ),
      (
        icon: Icons.workspace_premium_outlined,
        title: 'Unlock better offers',
        text: 'Loans and cards at better terms',
        done: false,
        route: '/products',
      ),
    ];
    final next = steps.indexWhere((s) => !s.done);
    final doneCount = steps.where((s) => s.done).length;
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
              Expanded(
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(4),
                  child: LinearProgressIndicator(
                    value: doneCount / steps.length,
                    minHeight: 8,
                    backgroundColor: AppColors.line,
                    valueColor: const AlwaysStoppedAnimation(AppColors.green),
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Text(
                '$doneCount of ${steps.length} done',
                style: const TextStyle(
                  color: AppColors.navy,
                  fontSize: 12,
                  fontWeight: FontWeight.w800,
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          for (var i = 0; i < steps.length; i++)
            _JourneyStep(
              index: i,
              icon: steps[i].icon,
              title: steps[i].title,
              text: steps[i].text,
              done: steps[i].done,
              current: i == next,
              last: i == steps.length - 1,
              onTap: () => context.push(steps[i].route),
            ),
        ],
      ),
    );
  }
}

class _JourneyStep extends StatelessWidget {
  const _JourneyStep({
    required this.index,
    required this.icon,
    required this.title,
    required this.text,
    required this.done,
    required this.current,
    required this.last,
    required this.onTap,
  });

  final int index;
  final IconData icon;
  final String title;
  final String text;
  final bool done;
  final bool current;
  final bool last;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final color = done
        ? AppColors.green
        : current
        ? AppColors.blue
        : AppColors.placeholder;
    return InkWell(
      borderRadius: BorderRadius.circular(12),
      onTap: done ? null : onTap,
      child: IntrinsicHeight(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Column(
              children: [
                Container(
                  width: 34,
                  height: 34,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: done || current ? color : Colors.white,
                    border: Border.all(color: color, width: 2),
                  ),
                  child: Icon(
                    done ? Icons.check_rounded : icon,
                    size: 18,
                    color: done || current ? Colors.white : color,
                  ),
                ),
                if (!last)
                  Expanded(
                    child: Container(
                      width: 2,
                      margin: const EdgeInsets.symmetric(vertical: 3),
                      color: done ? AppColors.green : AppColors.line,
                    ),
                  ),
              ],
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Padding(
                padding: EdgeInsets.only(top: 6, bottom: last ? 0 : 14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: TextStyle(
                        color: done ? AppColors.muted : AppColors.navy,
                        fontSize: 14,
                        fontWeight: FontWeight.w800,
                        decoration: done ? TextDecoration.lineThrough : null,
                        decorationColor: AppColors.muted,
                      ),
                    ),
                    Text(
                      text,
                      style: const TextStyle(
                        color: AppColors.muted,
                        fontSize: 12,
                      ),
                    ),
                  ],
                ),
              ),
            ),
            if (current)
              Padding(
                padding: EdgeInsets.only(top: 6),
                child: Text(
                  'Start →',
                  style: TextStyle(
                    color: AppColors.blue,
                    fontSize: 12.5,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

// The 300–900 scale split into bands, with a marker for the customer's score.
class ScoreRangeCard extends StatelessWidget {
  const ScoreRangeCard({super.key, this.score});

  final int? score;

  static const _bands = [
    (
      label: 'Poor',
      range: '300–549',
      from: 300,
      to: 549,
      color: AppColors.scorePoor,
    ),
    (
      label: 'Average',
      range: '550–649',
      from: 550,
      to: 649,
      color: AppColors.scoreAverage,
    ),
    (
      label: 'Good',
      range: '650–749',
      from: 650,
      to: 749,
      color: AppColors.scoreGood,
    ),
    (
      label: 'Excellent',
      range: '750–900',
      from: 750,
      to: 900,
      color: AppColors.scoreExcellent,
    ),
  ];

  @override
  Widget build(BuildContext context) {
    final value = score;
    final message = value == null
        ? 'Most lenders look for 750+ before approving loans and cards at their best rates.'
        : value >= 750
        ? 'You are in the top band. Lenders see you as a low-risk borrower.'
        : 'You are ${750 - value} points away from the Excellent band (750+).';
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
          LayoutBuilder(
            builder: (context, box) {
              final fraction = value == null
                  ? null
                  : ((value.clamp(300, 900) - 300) / 600);
              return SizedBox(
                height: value == null ? 12 : 34,
                child: Stack(
                  clipBehavior: Clip.none,
                  children: [
                    Positioned(
                      left: 0,
                      right: 0,
                      bottom: 0,
                      child: Row(
                        children: [
                          for (final band in _bands)
                            Expanded(
                              flex: band.to - band.from + 1,
                              child: Container(
                                height: 12,
                                margin: const EdgeInsets.symmetric(
                                  horizontal: 1.5,
                                ),
                                decoration: BoxDecoration(
                                  color: band.color,
                                  borderRadius: BorderRadius.circular(6),
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),
                    if (fraction != null)
                      Positioned(
                        left: (box.maxWidth * fraction - 22).clamp(
                          0.0,
                          box.maxWidth - 44,
                        ),
                        top: 0,
                        child: Container(
                          width: 44,
                          padding: const EdgeInsets.symmetric(vertical: 2),
                          decoration: BoxDecoration(
                            color: AppColors.navy,
                            borderRadius: BorderRadius.circular(6),
                          ),
                          child: Text(
                            '$value',
                            textAlign: TextAlign.center,
                            style: const TextStyle(
                              color: Colors.white,
                              fontSize: 11,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
              );
            },
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              for (final band in _bands)
                Expanded(
                  child: Column(
                    children: [
                      Text(
                        band.label,
                        style: TextStyle(
                          color: band.color,
                          fontSize: 12,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                      Text(
                        band.range,
                        style: const TextStyle(
                          color: AppColors.muted,
                          fontSize: 10.5,
                        ),
                      ),
                    ],
                  ),
                ),
            ],
          ),
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: AppColors.sky,
              borderRadius: BorderRadius.circular(10),
            ),
            child: Row(
              children: [
                Icon(
                  Icons.lightbulb_outline_rounded,
                  size: 18,
                  color: AppColors.blue,
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    message,
                    style: const TextStyle(
                      color: AppColors.navy,
                      fontSize: 12,
                      height: 1.35,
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

const _videoGradients = [
  [Color(0xFF0B3C9C), Color(0xFF2F7BFF)],
  [Color(0xFF0E7A4F), Color(0xFF3CC98A)],
  [Color(0xFF6B2FB3), Color(0xFFA66BFF)],
  [Color(0xFFC2410C), Color(0xFFFF8A3D)],
  [Color(0xFF0F5C73), Color(0xFF3CB8D6)],
];

// Short animated explainer videos from the Learn tab.
class HomeVideos extends StatelessWidget {
  const HomeVideos({super.key});

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 150,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        clipBehavior: Clip.none,
        itemCount: learnVideos.length,
        separatorBuilder: (_, _) => const SizedBox(width: 10),
        itemBuilder: (context, i) {
          final video = learnVideos[i];
          final colors = _videoGradients[i % _videoGradients.length];
          return InkWell(
            borderRadius: BorderRadius.circular(AppRadius.md),
            onTap: () => Navigator.of(context).push(
              MaterialPageRoute<void>(
                builder: (_) => VideoPlayerPage(video: video, colors: colors),
              ),
            ),
            child: Container(
              width: 200,
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: colors,
                ),
                borderRadius: BorderRadius.circular(AppRadius.md),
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
                          color: Colors.white,
                          shape: BoxShape.circle,
                        ),
                        child: Icon(
                          Icons.play_arrow_rounded,
                          color: colors.first,
                        ),
                      ),
                      const Spacer(),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 8,
                          vertical: 3,
                        ),
                        decoration: BoxDecoration(
                          color: const Color(0x33000000),
                          borderRadius: BorderRadius.circular(AppRadius.pill),
                        ),
                        child: Text(
                          video.duration,
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const Spacer(),
                  Text(
                    video.title,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 14,
                      fontWeight: FontWeight.w800,
                      height: 1.25,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    video.summary,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: Color(0xD9FFFFFF),
                      fontSize: 11,
                    ),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}

// Long-form credit guides from the Learn tab.
class HomeGuides extends StatelessWidget {
  const HomeGuides({super.key});

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        for (final guide in creditGuides)
          Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: InkWell(
              borderRadius: BorderRadius.circular(AppRadius.md),
              onTap: () => context.push('/guides/${guide.slug}'),
              child: Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(AppRadius.md),
                  border: Border.all(color: AppColors.cardBorder),
                ),
                child: Row(
                  children: [
                    Container(
                      width: 44,
                      height: 44,
                      decoration: BoxDecoration(
                        color: AppColors.sky,
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Icon(
                        guideIconData(guide.icon),
                        color: AppColors.blue,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            guide.title,
                            style: const TextStyle(
                              color: AppColors.navy,
                              fontSize: 13.5,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            guide.readTime,
                            style: const TextStyle(
                              color: AppColors.muted,
                              fontSize: 11.5,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const Icon(
                      Icons.chevron_right_rounded,
                      color: AppColors.muted,
                    ),
                  ],
                ),
              ),
            ),
          ),
      ],
    );
  }
}

// Same impact figures and bank list as the landing page and website.
class HomeImpact extends StatelessWidget {
  const HomeImpact({super.key});

  static const _stats = [
    (Icons.groups_rounded, '100,000+', 'Customers helped'),
    (Icons.handshake_rounded, '₹2,500+ Cr', 'Loans assisted'),
    (Icons.trending_up_rounded, '99%', 'See improvement'),
    (Icons.apartment_rounded, '40+', 'Bank & lender partners'),
  ];

  static const _banks = [
    'assets/banks/bank-sbi.svg',
    'assets/banks/bank-hdfc.svg',
    'assets/banks/bank-icici.svg',
    'assets/banks/bank-axis.svg',
    'assets/banks/bank-kotak.svg',
    'assets/banks/bank-bob.png',
    'assets/banks/bank-pnb.svg',
    'assets/banks/bank-canara.svg',
    'assets/banks/bank-union.svg',
    'assets/banks/bank-idfc.svg',
  ];

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 18, 16, 16),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFF0B2F72), Color(0xFF1746A2)],
        ),
        borderRadius: BorderRadius.circular(AppRadius.lg),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Text(
            'Why people trust Scorenow',
            style: TextStyle(
              color: Colors.white,
              fontSize: 16,
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 14),
          GridView.count(
            crossAxisCount: 2,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 10,
            crossAxisSpacing: 10,
            childAspectRatio: 2.1,
            children: [
              for (final (icon, value, label) in _stats)
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: const Color(0x1AFFFFFF),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: const Color(0x26FFFFFF)),
                  ),
                  child: Row(
                    children: [
                      Icon(icon, color: AppColors.mint, size: 22),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            FittedBox(
                              fit: BoxFit.scaleDown,
                              child: Text(
                                value,
                                style: TextStyle(
                                  fontFamily: AppDesign.headingFont,
                                  color: Colors.white,
                                  fontSize: 16,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                            ),
                            Text(
                              label,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                color: Color(0xCCFFFFFF),
                                fontSize: 10.5,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
            ],
          ),
          const SizedBox(height: 16),
          const Text(
            'Commonly used banks and lenders',
            style: TextStyle(
              color: Color(0xCCFFFFFF),
              fontSize: 12,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 10),
          const _BankTicker(banks: _banks),
        ],
      ),
    );
  }
}

// Bank logos that scroll continuously.
class _BankTicker extends StatefulWidget {
  const _BankTicker({required this.banks});

  final List<String> banks;

  @override
  State<_BankTicker> createState() => _BankTickerState();
}

class _BankTickerState extends State<_BankTicker> {
  final _controller = ScrollController();
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(const Duration(milliseconds: 40), (_) {
      if (!_controller.hasClients) return;
      final max = _controller.position.maxScrollExtent;
      final next = _controller.offset + 1;
      _controller.jumpTo(next >= max / 2 ? 0 : next);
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
    final logos = [...widget.banks, ...widget.banks];
    return SizedBox(
      height: 44,
      child: ListView.separated(
        controller: _controller,
        scrollDirection: Axis.horizontal,
        physics: const NeverScrollableScrollPhysics(),
        itemCount: logos.length,
        separatorBuilder: (_, _) => const SizedBox(width: 8),
        itemBuilder: (context, i) {
          final path = logos[i];
          return Container(
            width: 86,
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(10),
            ),
            child: path.endsWith('.svg')
                ? SvgPicture.asset(path, fit: BoxFit.contain)
                : Image.asset(path, fit: BoxFit.contain),
          );
        },
      ),
    );
  }
}

typedef _ExploreCard = ({
  String icon,
  String title,
  String text,
  String url,
  List<Color> colors,
});

// Paisabazaar-style "Explore more by us": other Scorenow services and channels.
class ExploreMoreByUs extends StatelessWidget {
  const ExploreMoreByUs({super.key});

  static List<_ExploreCard> get _cards => [
    (
      icon: '78da614c0f6c1161',
      title: 'Scorenow for Business',
      text: 'CMR and business credit reports',
      url: 'https://scorenow.in/business',
      colors: [Color(0xFFEAF1FF), Color(0xFFD6E6FF)],
    ),
    (
      icon: '0b1794fb465020f2',
      title: 'Become a partner',
      text: 'Earn by referring customers',
      url: 'https://scorenow.in/partner/apply',
      colors: [Color(0xFFE7F8F0), Color(0xFFCDEFDF)],
    ),
    (
      icon: '953d8caf7b33e789',
      title: 'Scorenow on the web',
      text: 'Your full dashboard at scorenow.in',
      url: 'https://scorenow.in',
      colors: [Color(0xFFEAF6FF), Color(0xFFD3EBFF)],
    ),
    (
      icon: '7e7a446b84557e61',
      title: 'Chat on WhatsApp',
      text: AppContact.phone,
      url: AppContact.whatsappUri(
        'Hello Scorenow, I need help with my credit score.',
      ).toString(),
      colors: [Color(0xFFF1EBFF), Color(0xFFE0D4FF)],
    ),
  ];

  static const _social = [
    ('youtube', 'https://youtube.com/@scorenow_india'),
    (
      'instagram',
      'https://www.instagram.com/scorenow_india?mdxt=MTM3a2xmaWNtcTlqZg==',
    ),
    ('facebook', 'https://www.facebook.com/share/1C3ZnKmG8o/'),
    ('x', 'https://x.com/Scorenow_india'),
    ('linkedin', 'https://linkedin.com/company/scorenow'),
  ];

  static Future<void> _open(String url) =>
      launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        GridView.count(
          crossAxisCount: 2,
          shrinkWrap: true,
          padding: EdgeInsets.zero,
          physics: const NeverScrollableScrollPhysics(),
          mainAxisSpacing: 10,
          crossAxisSpacing: 10,
          childAspectRatio: 1.25,
          children: [
            for (final card in _cards)
              InkWell(
                borderRadius: BorderRadius.circular(AppRadius.md),
                onTap: () => _open(card.url),
                child: Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                      colors: card.colors,
                    ),
                    borderRadius: BorderRadius.circular(AppRadius.md),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Image.asset(
                            'assets/icons-3d/image-${card.icon}.png',
                            width: 44,
                            height: 44,
                          ),
                          const Spacer(),
                          const Icon(
                            Icons.north_east_rounded,
                            size: 16,
                            color: AppColors.navy,
                          ),
                        ],
                      ),
                      const Spacer(),
                      Text(
                        card.title,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: AppColors.navy,
                          fontSize: 13,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                      Text(
                        card.text,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: AppColors.muted,
                          fontSize: 11,
                          height: 1.3,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
          ],
        ),
        const SizedBox(height: 16),
        const Text(
          'Follow us',
          textAlign: TextAlign.center,
          style: TextStyle(
            color: AppColors.navy,
            fontSize: 13,
            fontWeight: FontWeight.w800,
          ),
        ),
        const SizedBox(height: 10),
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            for (final (name, url) in _social)
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 6),
                child: Semantics(
                  button: true,
                  label: 'Scorenow on $name',
                  child: InkWell(
                    customBorder: const CircleBorder(),
                    onTap: () => _open(url),
                    child: Container(
                      width: 42,
                      height: 42,
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        shape: BoxShape.circle,
                        border: Border.all(color: AppColors.cardBorder),
                        boxShadow: AppShadow.card,
                      ),
                      child: Image.asset('assets/icons-3d/social-$name.png'),
                    ),
                  ),
                ),
              ),
          ],
        ),
      ],
    );
  }
}
