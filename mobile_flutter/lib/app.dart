import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:scorenow_mobile/core/app_services.dart';
import 'package:scorenow_mobile/core/router.dart';
import 'package:scorenow_mobile/core/theme.dart';
import 'package:scorenow_mobile/features/cms/app_status_gate.dart';
import 'package:scorenow_mobile/features/dashboard/dashboard_host.dart';
import 'package:scorenow_mobile/widgets/animated_splash.dart';

class ScoreNowApp extends StatefulWidget {
  const ScoreNowApp({super.key, required this.services, this.preview = false});

  final AppServices services;
  final bool preview;

  @override
  State<ScoreNowApp> createState() => _ScoreNowAppState();
}

class _ScoreNowAppState extends State<ScoreNowApp> {
  late final GoRouter _router = createRouter(widget.services);
  late bool _splashDone = widget.preview;
  int _designVersion = 0;

  @override
  void initState() {
    super.initState();
    widget.services.remoteConfig.addListener(_onRemoteConfig);
  }

  // Widgets built as `const` do not rebuild on their own, so repaint the whole
  // tree when the owner publishes new fonts, colours, text size or corners.
  void _onRemoteConfig() {
    final version = widget.services.remoteConfig.designVersion;
    if (version == _designVersion || !mounted) return;
    _designVersion = version;
    setState(() {});
    void rebuild(Element element) {
      element.markNeedsBuild();
      element.visitChildren(rebuild);
    }

    (context as Element).visitChildren(rebuild);
  }

  @override
  void dispose() {
    widget.services.remoteConfig.removeListener(_onRemoteConfig);
    _router.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final auth = widget.services.auth;
    return AppScope(
      services: widget.services,
      child: DashboardHost(
        services: widget.services,
        child: MaterialApp.router(
          title: 'ScoreNow',
          debugShowCheckedModeBanner: false,
          theme: buildAppTheme(),
          routerConfig: _router,
          builder: (context, child) => AnnotatedRegion<SystemUiOverlayStyle>(
            value: SystemUiOverlayStyle.dark,
            child: Stack(
              children: [
                MediaQuery.withClampedTextScaling(
                  maxScaleFactor: 1.15,
                  child: Builder(
                    builder: (context) => MediaQuery(
                      data: MediaQuery.of(context).copyWith(
                        textScaler: TextScaler.linear(
                          MediaQuery.textScalerOf(context).scale(1) *
                              AppDesign.textScale,
                        ),
                      ),
                      child: AppStatusGate(
                        remote: widget.services.remoteConfig,
                        child: child ?? const SizedBox.shrink(),
                      ),
                    ),
                  ),
                ),
                if (!_splashDone)
                  ListenableBuilder(
                    listenable: auth,
                    builder: (context, _) => AnimatedSplash(
                      ready: auth.ready,
                      onDone: () => setState(() => _splashDone = true),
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
