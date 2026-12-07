import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart' hide Text;
import 'package:scorenow_mobile/core/app_text.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/remote_config.dart';
import '../../core/theme.dart';

// Owner-controlled app status: maintenance screen, required update, and a dismissible update prompt.
class AppStatusGate extends StatefulWidget {
  const AppStatusGate({super.key, required this.remote, required this.child});

  final RemoteConfigController remote;
  final Widget child;

  @override
  State<AppStatusGate> createState() => _AppStatusGateState();
}

class _AppStatusGateState extends State<AppStatusGate> {
  bool _updateDismissed = false;
  bool _retrying = false;

  String get _storeUrl {
    final config = widget.remote.config;
    final ios = !kIsWeb && defaultTargetPlatform == TargetPlatform.iOS;
    final url = ios ? config.iosUrl : config.androidUrl;
    return url.isNotEmpty ? url : (ios ? config.androidUrl : config.iosUrl);
  }

  Future<void> _openStore() async {
    final uri = Uri.tryParse(_storeUrl);
    if (uri == null || _storeUrl.isEmpty) return;
    await launchUrl(uri, mode: LaunchMode.externalApplication);
  }

  Future<void> _retry() async {
    setState(() => _retrying = true);
    await widget.remote.refresh();
    if (mounted) setState(() => _retrying = false);
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: widget.remote,
      builder: (context, _) {
        final remote = widget.remote;
        final config = remote.config;
        Widget? blocker;
        if (config.maintenanceEnabled) {
          blocker = _FullScreen(
            icon: Icons.build_circle_rounded,
            title: "We'll be back soon",
            message: config.maintenanceMessage.isNotEmpty
                ? config.maintenanceMessage
                : 'ScoreNow is getting an upgrade. Please try again in a little while.',
            action: _retrying ? 'Checking…' : 'Try again',
            onAction: _retrying ? null : _retry,
          );
        } else if (remote.mustUpdate) {
          blocker = _FullScreen(
            icon: Icons.system_update_rounded,
            title: 'Update required',
            message: config.updateMessage.isNotEmpty
                ? config.updateMessage
                : 'A newer version of ScoreNow is needed to continue. It only takes a minute.',
            action: 'Update now',
            onAction: _storeUrl.isEmpty ? null : _openStore,
          );
        }
        final showPrompt =
            blocker == null &&
            !_updateDismissed &&
            remote.canUpdate &&
            _storeUrl.isNotEmpty;
        return Stack(
          children: [
            widget.child,
            if (showPrompt)
              Positioned(
                left: 12,
                right: 12,
                bottom: 12 + MediaQuery.paddingOf(context).bottom + 64,
                child: _UpdatePrompt(
                  message: config.updateMessage.isNotEmpty
                      ? config.updateMessage
                      : 'A new version of ScoreNow is available.',
                  onUpdate: _openStore,
                  onDismiss: () => setState(() => _updateDismissed = true),
                ),
              ),
            if (blocker != null) Positioned.fill(child: blocker),
          ],
        );
      },
    );
  }
}

class _FullScreen extends StatelessWidget {
  const _FullScreen({
    required this.icon,
    required this.title,
    required this.message,
    required this.action,
    required this.onAction,
  });

  final IconData icon;
  final String title;
  final String message;
  final String action;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: AppColors.bg,
      child: SafeArea(
        child: Center(
          child: Padding(
            padding: const EdgeInsets.all(28),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: 96,
                  height: 96,
                  decoration: const BoxDecoration(
                    color: AppColors.sky,
                    shape: BoxShape.circle,
                  ),
                  child: Icon(icon, size: 52, color: AppColors.blue),
                ),
                const SizedBox(height: 22),
                Text(
                  title,
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                    fontSize: 22,
                    fontWeight: FontWeight.w900,
                    color: AppColors.navy,
                  ),
                ),
                const SizedBox(height: 10),
                Text(
                  message,
                  textAlign: TextAlign.center,
                  style: const TextStyle(color: AppColors.muted, height: 1.45),
                ),
                const SizedBox(height: 24),
                FilledButton(
                  style: FilledButton.styleFrom(
                    backgroundColor: AppColors.buttonBlue,
                    minimumSize: const Size(200, 48),
                    shape: const StadiumBorder(),
                  ),
                  onPressed: onAction,
                  child: Text(action),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _UpdatePrompt extends StatelessWidget {
  const _UpdatePrompt({
    required this.message,
    required this.onUpdate,
    required this.onDismiss,
  });

  final String message;
  final VoidCallback onUpdate;
  final VoidCallback onDismiss;

  @override
  Widget build(BuildContext context) {
    return Material(
      elevation: 8,
      color: AppColors.navy,
      borderRadius: BorderRadius.circular(AppRadius.md),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 10, 6, 10),
        child: Row(
          children: [
            const Icon(Icons.system_update_rounded, color: AppColors.gold),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                message,
                style: const TextStyle(color: Colors.white, fontSize: 13),
              ),
            ),
            TextButton(
              onPressed: onUpdate,
              child: const Text(
                'Update',
                style: TextStyle(
                  color: AppColors.gold,
                  fontWeight: FontWeight.w800,
                ),
              ),
            ),
            IconButton(
              tooltip: 'Dismiss',
              onPressed: onDismiss,
              icon: const Icon(Icons.close, color: Colors.white70, size: 18),
            ),
          ],
        ),
      ),
    );
  }
}
