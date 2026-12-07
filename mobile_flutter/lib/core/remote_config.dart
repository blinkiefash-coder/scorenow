import 'dart:async';
import 'dart:convert';

import 'package:flutter/widgets.dart';
import 'package:http/http.dart' as http;
import 'package:package_info_plus/package_info_plus.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'config.dart';
import 'app_text.dart' show AppEdit;
import 'theme.dart';

// Owner-controlled app settings from the superadmin "Mobile app" editor (GET /api/cms/mobile).
// The last copy is cached so the app starts with it offline. A publish reaches open apps in
// real time through /api/cms/stream; the app also refreshes when it returns to the foreground.

class CmsBlock {
  const CmsBlock({required this.id, required this.type, required this.props});

  factory CmsBlock.fromJson(Map<String, dynamic> json) => CmsBlock(
    id: _str(json['id']),
    type: _str(json['type']),
    props: json['props'] is Map<String, dynamic>
        ? json['props'] as Map<String, dynamic>
        : const {},
  );

  final String id;
  final String type;
  final Map<String, dynamic> props;

  String prop(String key) => _str(props[key]);

  List<Map<String, dynamic>> get items => props['items'] is List
      ? (props['items'] as List).whereType<Map<String, dynamic>>().toList()
      : const [];
}

class MobileHomeItem {
  const MobileHomeItem({
    required this.id,
    required this.builtin,
    required this.hidden,
    required this.title,
    required this.subtitle,
    required this.blocks,
  });

  factory MobileHomeItem.fromJson(Map<String, dynamic> json) => MobileHomeItem(
    id: _str(json['id']),
    builtin: _str(json['builtin']),
    hidden: json['hidden'] == true,
    title: _str(json['title']),
    subtitle: _str(json['subtitle']),
    blocks: _blocks(json['blocks']),
  );

  final String id;
  final String builtin;
  final bool hidden;
  final String title;
  final String subtitle;
  final List<CmsBlock> blocks;
}

class MobileQuickAction {
  const MobileQuickAction({
    required this.label,
    required this.icon,
    required this.link,
  });

  final String label;
  final String icon;
  final String link;
}

class MobilePage {
  const MobilePage({
    required this.slug,
    required this.title,
    required this.published,
    required this.blocks,
  });

  final String slug;
  final String title;
  final bool published;
  final List<CmsBlock> blocks;
}

class MobileConfig {
  const MobileConfig({
    this.announcementEnabled = false,
    this.announcementText = '',
    this.announcementLink = '',
    this.announcementTone = 'info',
    this.maintenanceEnabled = false,
    this.maintenanceMessage = '',
    this.minVersion = '',
    this.latestVersion = '',
    this.updateMessage = '',
    this.androidUrl = '',
    this.iosUrl = '',
    this.phone = '',
    this.whatsapp = '',
    this.email = '',
    this.home = const [],
    this.quickActions = const [],
    this.pages = const [],
  });

  factory MobileConfig.fromJson(Map<String, dynamic> json) {
    Map<String, dynamic> part(String key) => json[key] is Map<String, dynamic>
        ? json[key] as Map<String, dynamic>
        : const {};
    final a = part('announcement');
    final m = part('maintenance');
    final u = part('update');
    final c = part('contact');
    List<Map<String, dynamic>> list(String key) => json[key] is List
        ? (json[key] as List).whereType<Map<String, dynamic>>().toList()
        : const [];
    return MobileConfig(
      announcementEnabled: a['enabled'] == true,
      announcementText: _str(a['text']),
      announcementLink: _str(a['link']),
      announcementTone: _str(a['tone']),
      maintenanceEnabled: m['enabled'] == true,
      maintenanceMessage: _str(m['message']),
      minVersion: _str(u['minVersion']),
      latestVersion: _str(u['latestVersion']),
      updateMessage: _str(u['message']),
      androidUrl: _str(u['androidUrl']),
      iosUrl: _str(u['iosUrl']),
      phone: _str(c['phone']),
      whatsapp: _str(c['whatsapp']),
      email: _str(c['email']),
      home: list('home').map(MobileHomeItem.fromJson).toList(),
      quickActions: list('quickActions')
          .map(
            (item) => MobileQuickAction(
              label: _str(item['label']),
              icon: _str(item['icon']),
              link: _str(item['link']),
            ),
          )
          .toList(),
      pages: list('pages')
          .map(
            (item) => MobilePage(
              slug: _str(item['slug']),
              title: _str(item['title']),
              published: item['published'] != false,
              blocks: _blocks(item['blocks']),
            ),
          )
          .toList(),
    );
  }

  final bool announcementEnabled;
  final String announcementText;
  final String announcementLink;
  final String announcementTone;
  final bool maintenanceEnabled;
  final String maintenanceMessage;
  final String minVersion;
  final String latestVersion;
  final String updateMessage;
  final String androidUrl;
  final String iosUrl;
  final String phone;
  final String whatsapp;
  final String email;
  final List<MobileHomeItem> home;
  final List<MobileQuickAction> quickActions;
  final List<MobilePage> pages;

  MobilePage? page(String slug) {
    for (final page in pages) {
      if (page.slug == slug && page.published) return page;
    }
    return null;
  }
}

// Support contacts used across the app. Owner values win; the defaults are today's numbers.
abstract final class AppContact {
  static MobileConfig _config = const MobileConfig();

  static String get phone =>
      _config.phone.isNotEmpty ? _config.phone : '+91 91141 41011';
  static String get phoneDial => phone.replaceAll(RegExp(r'[\s-]'), '');
  static String get whatsapp =>
      _config.whatsapp.isNotEmpty ? _config.whatsapp : '919114141011';
  static String get email =>
      _config.email.isNotEmpty ? _config.email : 'info@scorenow.in';

  static Uri whatsappUri(String message) =>
      Uri.https('wa.me', '/$whatsapp', {'text': message});
}

String _str(Object? value) => value is String ? value : '';

List<CmsBlock> _blocks(Object? value) => value is List
    ? value.whereType<Map<String, dynamic>>().map(CmsBlock.fromJson).toList()
    : const [];

// Compares dotted versions numerically; returns <0 when a is older than b.
int compareVersions(String a, String b) {
  List<int> parts(String value) => value
      .split('+')
      .first
      .split('.')
      .map((part) => int.tryParse(part) ?? 0)
      .toList();
  final left = parts(a);
  final right = parts(b);
  for (var i = 0; i < 4; i++) {
    final x = i < left.length ? left[i] : 0;
    final y = i < right.length ? right[i] : 0;
    if (x != y) return x.compareTo(y);
  }
  return 0;
}

class RemoteConfigController extends ChangeNotifier
    with WidgetsBindingObserver {
  RemoteConfigController({http.Client? client})
    : _client = client ?? http.Client();

  static const _cacheKey = 'scorenow-mobile-config';

  final http.Client _client;
  MobileConfig _config = const MobileConfig();
  int _version = -1;
  // Bumped when fonts, colours, text size or corners change, so the app can repaint everything.
  int designVersion = 0;
  String appVersion = '';
  StreamSubscription<String>? _stream;
  Timer? _retry;
  int _failures = 0;
  bool _started = false;

  MobileConfig get config => _config;

  bool get mustUpdate =>
      appVersion.isNotEmpty &&
      _config.minVersion.isNotEmpty &&
      compareVersions(appVersion, _config.minVersion) < 0;

  bool get canUpdate =>
      appVersion.isNotEmpty &&
      _config.latestVersion.isNotEmpty &&
      compareVersions(appVersion, _config.latestVersion) < 0;

  Future<void> start() async {
    if (_started) return;
    _started = true;
    WidgetsBinding.instance.addObserver(this);
    try {
      appVersion = (await PackageInfo.fromPlatform()).version;
    } catch (_) {
      appVersion = '';
    }
    try {
      final prefs = await SharedPreferences.getInstance();
      final cached = prefs.getString(_cacheKey);
      if (cached != null) {
        _apply(jsonDecode(cached) as Map<String, dynamic>, cache: false);
      }
    } catch (_) {}
    await refresh();
    _listen();
  }

  Future<void> refresh() async {
    try {
      final response = await _client
          .get(Uri.parse('$apiBaseUrl/api/cms/mobile'))
          .timeout(const Duration(seconds: 15));
      if (response.statusCode != 200) return;
      _apply(jsonDecode(response.body) as Map<String, dynamic>);
    } catch (_) {
      // Keep the cached copy when offline.
    }
  }

  // Superadmin app preview: show the unsaved draft without fetching or caching.
  // Repaints every screen, including const widgets (see ScoreNowApp).
  void repaintAll() {
    designVersion++;
    notifyListeners();
  }

  void applyPreview(Map<String, dynamic> mobile) =>
      _apply({'version': _version, 'mobile': mobile}, cache: false);

  void _apply(Map<String, dynamic> body, {bool cache = true}) {
    final mobile = body['mobile'];
    if (mobile is! Map<String, dynamic>) return;
    _version = body['version'] is int ? body['version'] as int : _version;
    _config = MobileConfig.fromJson(mobile);
    AppContact._config = _config;
    final theme = mobile['theme'];
    final designChanged = AppDesign.apply(
      theme is Map<String, dynamic> ? theme : const {},
    );
    final textsChanged = AppEdit.apply(mobile['texts'], mobile['hidden']);
    if (designChanged || textsChanged) designVersion++;
    notifyListeners();
    if (cache) {
      SharedPreferences.getInstance()
          .then((prefs) => prefs.setString(_cacheKey, jsonEncode(body)))
          .catchError((_) => false);
    }
  }

  void _listen() {
    _stream?.cancel();
    _retry?.cancel();
    final request = http.Request('GET', Uri.parse('$apiBaseUrl/api/cms/stream'))
      ..headers['Accept'] = 'text/event-stream';
    _client
        .send(request)
        .then((response) {
          _failures = 0;
          var event = '';
          _stream = response.stream
              .transform(utf8.decoder)
              .transform(const LineSplitter())
              .listen(
                (line) {
                  if (line.startsWith('event:')) event = line.substring(6).trim();
                  if (line.startsWith('data:') && event == 'version') {
                    final version = int.tryParse(line.substring(5).trim());
                    if (version != null && version != _version) refresh();
                  }
                },
                onDone: _scheduleRetry,
                onError: (_) => _scheduleRetry(),
                cancelOnError: true,
              );
        })
        .catchError((Object _) {
          _scheduleRetry();
        });
  }

  void _scheduleRetry() {
    _retry?.cancel();
    _failures = (_failures + 1).clamp(1, 6);
    _retry = Timer(Duration(seconds: 2 << _failures), _listen);
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      refresh();
      _listen();
    } else if (state == AppLifecycleState.paused) {
      _retry?.cancel();
      _stream?.cancel();
      _stream = null;
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _retry?.cancel();
    _stream?.cancel();
    _client.close();
    super.dispose();
  }
}
