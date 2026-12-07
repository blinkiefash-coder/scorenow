import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart' hide Text;
import 'package:flutter/services.dart';
import 'package:scorenow_mobile/core/app_text.dart';
import 'package:scorenow_mobile/core/theme.dart';
import 'package:scorenow_mobile/models/report.dart';
import 'package:scorenow_mobile/widgets/bureau_logo.dart';

const _minVisible = Duration(milliseconds: 5200);
const _introDuration = Duration(milliseconds: 4600);
const _exitDuration = Duration(milliseconds: 480);
const _loopDuration = Duration(seconds: 6);

// Matches @color/splash_navy in the Android launch theme so the hand-off is seamless.
const _navy = Color(0xFF0B2F72);
const _deep = Color(0xFF061B45);

const _minScore = 300;
const _maxScore = 900;
const _demoScore = 782;

// Launch overlay: stays until the minimum display time has passed and auth is restored.
class AnimatedSplash extends StatefulWidget {
  const AnimatedSplash({super.key, required this.ready, required this.onDone});

  final bool ready;
  final VoidCallback onDone;

  @override
  State<AnimatedSplash> createState() => _AnimatedSplashState();
}

class _AnimatedSplashState extends State<AnimatedSplash>
    with TickerProviderStateMixin {
  late final AnimationController _intro = AnimationController(
    vsync: this,
    duration: _introDuration,
  );
  late final AnimationController _loop = AnimationController(
    vsync: this,
    duration: _loopDuration,
  );
  late final AnimationController _exit = AnimationController(
    vsync: this,
    duration: _exitDuration,
    value: 1,
  );

  late final Animation<double> _brand = _seg(0, 0.16, Curves.easeOutBack);
  late final Animation<double> _gaugeIn = _seg(0.05, 0.18);
  late final Animation<double> _gauge = _seg(0.1, 0.46, Curves.easeOutCubic);
  late final Animation<double> _badge = _seg(0.44, 0.54, Curves.easeOutBack);
  late final Animation<double> _burst = _seg(0.45, 0.62, Curves.easeOut);
  late final Animation<double> _headline = _seg(0.22, 0.36);
  late final Animation<double> _highlight = _seg(0.3, 0.44, Curves.easeOutBack);
  late final Animation<double> _subtitle = _seg(0.4, 0.52);
  late final List<Animation<double>> _logos = [
    for (var i = 0; i < 4; i++)
      _seg(0.48 + i * 0.05, 0.6 + i * 0.05, Curves.easeOutBack),
  ];
  late final List<Animation<double>> _chips = [
    for (var i = 0; i < 3; i++)
      _seg(0.68 + i * 0.05, 0.8 + i * 0.05, Curves.easeOutBack),
  ];
  late final Animation<double> _status = _seg(0.1, 0.22);

  Timer? _minTimer;
  bool _minElapsed = false;
  bool _exiting = false;
  bool _started = false;

  Animation<double> _seg(
    double begin,
    double end, [
    Curve curve = Curves.easeOutCubic,
  ]) => CurvedAnimation(
    parent: _intro,
    curve: Interval(begin, end, curve: curve),
  );

  @override
  void initState() {
    super.initState();
    _minTimer = Timer(_minVisible, () {
      _minElapsed = true;
      _leave();
    });
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    if (MediaQuery.of(context).disableAnimations) {
      _intro.value = 1;
    } else {
      _intro.forward();
      _loop.repeat();
    }
    if (widget.ready) _leave();
  }

  @override
  void didUpdateWidget(covariant AnimatedSplash oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.ready && !oldWidget.ready) _leave();
  }

  void _leave() {
    if (_exiting || !_minElapsed || !widget.ready) return;
    _exiting = true;
    _exit.reverse().whenComplete(() {
      if (mounted) widget.onDone();
    });
  }

  @override
  void dispose() {
    _minTimer?.cancel();
    _intro.dispose();
    _loop.dispose();
    _exit.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.light.copyWith(
        statusBarColor: Colors.transparent,
        systemNavigationBarColor: _deep,
      ),
      child: AnimatedBuilder(
        animation: _exit,
        builder: (context, child) {
          final t = Curves.easeInCubic.transform(_exit.value);
          return Opacity(
            opacity: t,
            child: Transform.scale(scale: 1 + 0.06 * (1 - t), child: child),
          );
        },
        // The splash sits above the Navigator, so it needs its own Material for text styling.
        child: Material(
          type: MaterialType.transparency,
          child: DefaultTextStyle(
            style: TextStyle(
              fontFamily: AppDesign.bodyFont,
              color: Colors.white,
              decoration: TextDecoration.none,
            ),
            child: DecoratedBox(
              decoration: const BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [_navy, Color(0xFF0A3D9C), _deep],
                  stops: [0, 0.5, 1],
                ),
              ),
              child: Stack(
                fit: StackFit.expand,
                children: [
                  RepaintBoundary(
                    child: CustomPaint(painter: _AuroraPainter(_loop)),
                  ),
                  SafeArea(
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 24),
                      child: Column(
                        children: [
                          const SizedBox(height: 28),
                          _brandLockup(),
                          const Spacer(flex: 3),
                          _scoreGauge(),
                          const Spacer(flex: 2),
                          _headlineBlock(),
                          const SizedBox(height: 16),
                          _bureauLogos(),
                          const Spacer(flex: 3),
                          _trustChips(),
                          const SizedBox(height: 20),
                          _reveal(_status, _statusLine(), dy: 8),
                          const SizedBox(height: 20),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _reveal(Animation<double> a, Widget child, {double dy = 16}) {
    return AnimatedBuilder(
      animation: a,
      builder: (context, child) => Opacity(
        opacity: a.value.clamp(0.0, 1.0),
        child: Transform.translate(
          offset: Offset(0, dy * (1 - a.value)),
          child: child,
        ),
      ),
      child: child,
    );
  }

  Widget _brandLockup() {
    return AnimatedBuilder(
      animation: _brand,
      builder: (context, child) => Opacity(
        opacity: _brand.value.clamp(0.0, 1.0),
        child: Transform.scale(scale: 0.7 + 0.3 * _brand.value, child: child),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 52,
            height: 52,
            padding: const EdgeInsets.all(7),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(16),
              boxShadow: const [
                BoxShadow(
                  color: Color(0x55020B24),
                  blurRadius: 16,
                  offset: Offset(0, 6),
                ),
              ],
            ),
            child: Image.asset('assets/brand/mark.png', fit: BoxFit.contain),
          ),
          const SizedBox(width: 12),
          Text.rich(
            TextSpan(
              children: [
                TextSpan(text: 'Score'),
                TextSpan(
                  text: 'now',
                  style: TextStyle(color: AppColors.gold),
                ),
              ],
            ),
            style: TextStyle(
              fontFamily: AppDesign.headingFont,
              fontSize: 32,
              fontWeight: FontWeight.w800,
              letterSpacing: -0.5,
            ),
          ),
        ],
      ),
    );
  }

  Widget _scoreGauge() {
    return AnimatedBuilder(
      animation: Listenable.merge([_gaugeIn, _gauge, _badge, _burst, _loop]),
      builder: (context, _) {
        final fraction =
            (_demoScore - _minScore) / (_maxScore - _minScore) * _gauge.value;
        final score = (_minScore + (_demoScore - _minScore) * _gauge.value)
            .round();
        final pulse = math.sin(_loop.value * 2 * math.pi * 3);
        return Opacity(
          opacity: _gaugeIn.value.clamp(0.0, 1.0),
          child: Transform.scale(
            scale: 0.85 + 0.15 * _gaugeIn.value,
            child: SizedBox(
              width: 232,
              height: 232,
              child: Stack(
                alignment: Alignment.center,
                children: [
                  Container(
                    width: 196 + 10 * pulse,
                    height: 196 + 10 * pulse,
                    decoration: const BoxDecoration(
                      shape: BoxShape.circle,
                      gradient: RadialGradient(
                        colors: [Color(0x554DA3FF), Color(0x002A6BE0)],
                      ),
                    ),
                  ),
                  CustomPaint(
                    size: const Size(232, 232),
                    painter: _GaugePainter(fraction, _burst.value),
                  ),
                  Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Text(
                        'Credit score',
                        style: TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.w600,
                          color: Color(0xE6FFFFFF),
                        ),
                      ),
                      Text(
                        '$score',
                        style: TextStyle(
                          fontFamily: AppDesign.headingFont,
                          fontSize: 56,
                          fontWeight: FontWeight.w800,
                          height: 1.1,
                          letterSpacing: -1,
                          fontFeatures: [FontFeature.tabularFigures()],
                        ),
                      ),
                      const SizedBox(height: 6),
                      Opacity(
                        opacity: _badge.value.clamp(0.0, 1.0),
                        child: Transform.scale(
                          scale: 0.6 + 0.4 * _badge.value,
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 14,
                              vertical: 5,
                            ),
                            decoration: BoxDecoration(
                              color: AppColors.green,
                              borderRadius: BorderRadius.circular(
                                AppRadius.pill,
                              ),
                            ),
                            child: const Text(
                              'Excellent',
                              style: TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }

  Widget _headlineBlock() {
    final headline = TextStyle(
      fontFamily: AppDesign.headingFont,
      fontSize: 24,
      fontWeight: FontWeight.w800,
      height: 1.2,
      letterSpacing: -0.4,
    );
    return Column(
      children: [
        _reveal(
          _headline,
          Text(
            'Know your credit score',
            textAlign: TextAlign.center,
            style: headline,
          ),
        ),
        const SizedBox(height: 4),
        AnimatedBuilder(
          animation: _highlight,
          builder: (context, child) => Opacity(
            opacity: _highlight.value.clamp(0.0, 1.0),
            child: Transform.scale(
              scale: 0.8 + 0.2 * _highlight.value,
              child: child,
            ),
          ),
          child: AnimatedBuilder(
            animation: _loop,
            builder: (context, child) {
              final x = -1.5 + 3 * ((_loop.value * 3) % 1);
              return ShaderMask(
                blendMode: BlendMode.srcIn,
                shaderCallback: (rect) => LinearGradient(
                  begin: Alignment(x - 0.6, 0),
                  end: Alignment(x + 0.6, 0),
                  colors: const [
                    Color(0xFF9CCBFF),
                    Colors.white,
                    Color(0xFF9CCBFF),
                  ],
                ).createShader(rect),
                child: child,
              );
            },
            child: Text(
              '& improve it',
              style: headline.copyWith(color: Colors.white, fontSize: 34),
            ),
          ),
        ),
        const SizedBox(height: 12),
        _reveal(
          _subtitle,
          const Text(
            'All 4 credit bureau reports in one place',
            textAlign: TextAlign.center,
            style: TextStyle(
              fontSize: 15.5,
              fontWeight: FontWeight.w600,
              height: 1.4,
              color: Color(0xE6FFFFFF),
            ),
          ),
        ),
      ],
    );
  }

  Widget _trustChips() {
    const items = [
      (Icons.lock_rounded, '100% secure'),
      (Icons.trending_up_rounded, 'No impact on score'),
      (Icons.bolt_rounded, 'Instant report'),
    ];
    return Wrap(
      alignment: WrapAlignment.center,
      spacing: 8,
      runSpacing: 8,
      children: [
        for (var i = 0; i < items.length; i++)
          _reveal(
            _chips[i],
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              decoration: BoxDecoration(
                color: const Color(0x24FFFFFF),
                borderRadius: BorderRadius.circular(AppRadius.pill),
                border: Border.all(color: const Color(0x33FFFFFF)),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(items[i].$1, size: 16, color: AppColors.mint),
                  const SizedBox(width: 6),
                  Text(
                    items[i].$2,
                    style: const TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ],
              ),
            ),
            dy: 10,
          ),
      ],
    );
  }

  Widget _bureauLogos() {
    const bureaus = [
      BureauId.cibil,
      BureauId.experian,
      BureauId.equifax,
      BureauId.crif,
    ];
    return Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        for (var i = 0; i < bureaus.length; i++)
          AnimatedBuilder(
            animation: _logos[i],
            builder: (context, child) => Opacity(
              opacity: _logos[i].value.clamp(0.0, 1.0),
              child: Transform.scale(
                scale: 0.5 + 0.5 * _logos[i].value,
                child: child,
              ),
            ),
            child: Container(
              width: 72,
              height: 36,
              margin: const EdgeInsets.symmetric(horizontal: 4),
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 7),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(10),
                boxShadow: const [
                  BoxShadow(
                    color: Color(0x44020B24),
                    blurRadius: 10,
                    offset: Offset(0, 4),
                  ),
                ],
              ),
              child: BureauLogo(bureau: bureaus[i]),
            ),
          ),
      ],
    );
  }

  // Loader dots, a progress bar that fills over the intro, and a rotating status message.
  Widget _statusLine() {
    return AnimatedBuilder(
      animation: Listenable.merge([_intro, _loop]),
      builder: (context, _) {
        final v = _intro.value;
        final message = v < 0.4
            ? 'Securing your connection…'
            : v < 0.75
            ? 'Connecting to credit bureaus…'
            : 'Almost ready…';
        return Column(
          children: [
            _dots(),
            const SizedBox(height: 12),
            AnimatedSwitcher(
              duration: const Duration(milliseconds: 300),
              transitionBuilder: (child, a) => FadeTransition(
                opacity: a,
                child: SlideTransition(
                  position: Tween(
                    begin: const Offset(0, 0.4),
                    end: Offset.zero,
                  ).animate(a),
                  child: child,
                ),
              ),
              child: Text(
                message,
                key: ValueKey(message),
                style: const TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w600,
                  color: Color(0xD9FFFFFF),
                ),
              ),
            ),
            const SizedBox(height: 10),
            Container(
              width: 180,
              height: 4,
              decoration: BoxDecoration(
                color: const Color(0x26FFFFFF),
                borderRadius: BorderRadius.circular(2),
              ),
              clipBehavior: Clip.antiAlias,
              alignment: Alignment.centerLeft,
              child: FractionallySizedBox(
                widthFactor: Curves.easeInOutCubic.transform(v),
                child: const DecoratedBox(
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      colors: [Color(0xFF9CCBFF), Colors.white],
                    ),
                  ),
                  child: SizedBox(height: 4),
                ),
              ),
            ),
          ],
        );
      },
    );
  }

  // Three dots bouncing in sequence; five 1.2s cycles per 6s loop so it wraps cleanly.
  Widget _dots() {
    final phase = (_loop.value * 5) % 1;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        for (var i = 0; i < 3; i++)
          Builder(
            builder: (context) {
              final p = (phase - i * 0.15) % 1;
              final lift = p < 0.4 ? math.sin(p / 0.4 * math.pi) : 0.0;
              return Container(
                margin: const EdgeInsets.symmetric(horizontal: 4),
                transform: Matrix4.translationValues(0, -6 * lift, 0),
                width: 8,
                height: 8,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: Color.lerp(
                    const Color(0x66FFFFFF),
                    Colors.white,
                    lift,
                  ),
                ),
              );
            },
          ),
      ],
    );
  }
}

// Credit-score arc that sweeps from poor (red) to excellent (green).
class _GaugePainter extends CustomPainter {
  _GaugePainter(this.fraction, this.burst);

  final double fraction;
  final double burst;

  static const _start = math.pi * 0.75;
  static const _sweep = math.pi * 1.5;

  @override
  void paint(Canvas canvas, Size size) {
    final center = size.center(Offset.zero);
    final radius = size.width / 2 - 10;
    final rect = Rect.fromCircle(center: center, radius: radius);
    const stroke = 12.0;

    canvas.drawArc(
      rect,
      _start,
      _sweep,
      false,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = stroke
        ..strokeCap = StrokeCap.round
        ..color = Colors.white.withValues(alpha: 0.14),
    );

    final tick = Paint()
      ..color = Colors.white.withValues(alpha: 0.3)
      ..strokeWidth = 1.5;
    for (var i = 0; i <= 12; i++) {
      final a = _start + _sweep * i / 12;
      final dir = Offset(math.cos(a), math.sin(a));
      canvas.drawLine(
        center + dir * (radius - 16),
        center + dir * (radius - 22),
        tick,
      );
    }

    if (fraction <= 0) return;
    final sweep = _sweep * fraction;
    canvas.drawArc(
      rect,
      _start,
      sweep,
      false,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = stroke
        ..strokeCap = StrokeCap.round
        ..shader = const SweepGradient(
          startAngle: 0,
          endAngle: _sweep,
          colors: [
            AppColors.scorePoor,
            AppColors.scoreAverage,
            AppColors.gold,
            AppColors.green,
          ],
          stops: [0, 0.35, 0.6, 1],
          transform: GradientRotation(_start),
        ).createShader(rect),
    );

    // The round cap reaches behind the gradient start and would pick up its green end.
    canvas.drawCircle(
      center + Offset(math.cos(_start), math.sin(_start)) * radius,
      stroke / 2,
      Paint()..color = AppColors.scorePoor,
    );

    final head =
        center +
        Offset(math.cos(_start + sweep), math.sin(_start + sweep)) * radius;
    canvas.drawCircle(
      head,
      13,
      Paint()
        ..color = Colors.white.withValues(alpha: 0.4)
        ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 6),
    );
    canvas.drawCircle(head, 7.5, Paint()..color = Colors.white);

    if (burst > 0 && burst < 1) {
      final spark = Paint();
      for (var i = 0; i < 12; i++) {
        final a = i / 12 * 2 * math.pi;
        final d = 10 + 34 * burst;
        spark.color = (i.isEven ? AppColors.mint : Colors.white).withValues(
          alpha: 1 - burst,
        );
        canvas.drawCircle(
          head + Offset(math.cos(a), math.sin(a)) * d,
          (i.isEven ? 3.2 : 2.2) * (1 - burst * 0.5),
          spark,
        );
      }
      canvas.drawCircle(
        head,
        8 + 26 * burst,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 2
          ..color = Colors.white.withValues(alpha: 0.8 * (1 - burst)),
      );
    }
  }

  @override
  bool shouldRepaint(_GaugePainter old) =>
      old.fraction != fraction || old.burst != burst;
}

// Slow drifting light orbs and twinkling particles behind the content.
class _AuroraPainter extends CustomPainter {
  _AuroraPainter(this.loop) : super(repaint: loop);

  final Animation<double> loop;

  static final _particles = List.generate(18, (i) {
    final r = math.Random(i * 7919 + 13);
    return (
      x: r.nextDouble(),
      y: r.nextDouble(),
      s: 1 + r.nextDouble() * 2,
      p: r.nextDouble(),
    );
  });

  @override
  void paint(Canvas canvas, Size size) {
    final t = loop.value * 2 * math.pi;
    void orb(Offset c, double radius, Color color) {
      canvas.drawCircle(
        c,
        radius,
        Paint()
          ..shader = RadialGradient(
            colors: [color, color.withValues(alpha: 0)],
          ).createShader(Rect.fromCircle(center: c, radius: radius)),
      );
    }

    final w = size.width;
    final h = size.height;
    orb(
      Offset(w * (0.85 + 0.08 * math.sin(t)), h * (0.12 + 0.05 * math.cos(t))),
      w * 0.75,
      const Color(0x553D8BFF),
    );
    orb(
      Offset(w * (0.1 + 0.08 * math.cos(t)), h * (0.88 + 0.04 * math.sin(t))),
      w * 0.8,
      const Color(0x3329C5F6),
    );

    final dot = Paint();
    for (final p in _particles) {
      final y = (p.y - loop.value * 0.12 + 1) % 1;
      final twinkle = 0.5 + 0.5 * math.sin(t * 3 + p.p * 2 * math.pi);
      dot.color = Colors.white.withValues(alpha: 0.06 + 0.22 * twinkle);
      canvas.drawCircle(Offset(p.x * w, y * h), p.s, dot);
    }
  }

  @override
  bool shouldRepaint(_AuroraPainter old) => false;
}
