import 'package:flutter/material.dart' hide Text;
import 'package:scorenow_mobile/core/app_text.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../core/remote_config.dart';
import '../../core/theme.dart';
import '../cms/cms_blocks.dart';

// 3D icon files for the icon keys offered in superadmin → Mobile app → Quick actions.
const _iconHashes = {
  'assistant': '7e7a446b84557e61',
  'support': '595dc8b28b982a37',
  'learn': '953d8caf7b33e789',
  'profile': 'ee4e7008110907f5',
  'card': '1d4a9bf1ec71ab79',
  'loan': 'd2cf65475ec75a74',
  'home_loan': '1bcac97a1936ebb9',
  'business': '0b1794fb465020f2',
  'deposit': '1c2db40da8b9f3b7',
  'money': '88ec06fd2a7fc36c',
};

String homeIconHash(String key) => _iconHashes[key] ?? _iconHashes['learn']!;

// Owner's announcement banner. Dismissing hides that exact message; a new message shows again.
class HomeAnnouncement extends StatefulWidget {
  const HomeAnnouncement({super.key, required this.config});

  final MobileConfig config;

  @override
  State<HomeAnnouncement> createState() => _HomeAnnouncementState();
}

class _HomeAnnouncementState extends State<HomeAnnouncement> {
  static const _key = 'scorenow-dismissed-announcement';
  String? _dismissed;
  bool _loaded = false;

  @override
  void initState() {
    super.initState();
    SharedPreferences.getInstance()
        .then((prefs) {
          if (mounted) {
            setState(() {
              _dismissed = prefs.getString(_key);
              _loaded = true;
            });
          }
        })
        .catchError((_) {
          if (mounted) setState(() => _loaded = true);
        });
  }

  Future<void> _dismiss() async {
    final text = widget.config.announcementText;
    setState(() => _dismissed = text);
    try {
      (await SharedPreferences.getInstance()).setString(_key, text);
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    final config = widget.config;
    if (!_loaded || _dismissed == config.announcementText) {
      return const SizedBox.shrink();
    }
    final (Color bg, Color fg, IconData icon) = switch (config.announcementTone) {
      'success' => (
        const Color(0xFFE7F8EF),
        const Color(0xFF0B7A4B),
        Icons.check_circle_rounded,
      ),
      'warning' => (
        const Color(0xFFFFF4DD),
        const Color(0xFF8A5A00),
        Icons.warning_amber_rounded,
      ),
      _ => (AppColors.sky, AppColors.blue, Icons.campaign_rounded),
    };
    final link = config.announcementLink;
    return Material(
      color: bg,
      borderRadius: BorderRadius.circular(AppRadius.md),
      child: InkWell(
        borderRadius: BorderRadius.circular(AppRadius.md),
        onTap: link.isEmpty ? null : () => openCmsLink(context, link),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(14, 10, 4, 10),
          child: Row(
            children: [
              Icon(icon, color: fg),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  config.announcementText,
                  style: TextStyle(
                    color: fg,
                    fontWeight: FontWeight.w700,
                    fontSize: 13,
                    height: 1.35,
                  ),
                ),
              ),
              if (link.isNotEmpty) Icon(Icons.chevron_right, color: fg),
              IconButton(
                tooltip: 'Dismiss',
                visualDensity: VisualDensity.compact,
                onPressed: _dismiss,
                icon: Icon(Icons.close, size: 18, color: fg),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
