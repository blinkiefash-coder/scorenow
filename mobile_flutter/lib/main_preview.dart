import 'dart:js_interop';

import 'dart:convert';

import 'package:flutter/widgets.dart';
import 'package:http/http.dart' as http;
import 'package:intl/date_symbol_data_local.dart';
import 'package:scorenow_mobile/app.dart';
import 'package:scorenow_mobile/core/api.dart';
import 'package:scorenow_mobile/core/app_services.dart';
import 'package:scorenow_mobile/core/app_text.dart';
import 'package:scorenow_mobile/core/auth.dart';
import 'package:scorenow_mobile/core/firebase_auth_service.dart';
import 'package:scorenow_mobile/models/auth_user.dart';
import 'package:web/web.dart' as web;

// Web build of the real app shown inside the superadmin "Mobile app" editor
// (frontend/public/app-preview). The editor posts the unsaved draft here:
//   {type: 'scorenow-mobile-preview', mobile: {...}, route: '/home'}
// A demo customer is signed in only in memory, so nothing touches real accounts.
Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await initializeDateFormatting('en_IN');
  final auth = AuthController();
  final services = AppServices(
    auth: auth,
    api: ApiClient(client: _PreviewClient()),
    firebase: FirebaseAuthService(),
  );
  auth.startPreview(
    const CustomerSession(
      user: AuthUser(
        id: 'preview',
        mobile: '9999999999',
        email: null,
        fullName: 'Priya Sharma',
      ),
      token: 'preview',
    ),
  );
  runApp(ScoreNowApp(services: services, preview: true));

  web.window.addEventListener(
    'message',
    (web.MessageEvent event) {
      if (event.origin != web.window.location.origin) return;
      final data = event.data.dartify();
      if (data is! Map || data['type'] != 'scorenow-mobile-preview') return;
      final editMode = data['editMode'] == true;
      if (editMode != AppEdit.editMode) {
        AppEdit.editMode = editMode;
        services.remoteConfig.repaintAll();
      }
      final mobile = data['mobile'];
      if (mobile is Map) {
        services.remoteConfig.applyPreview(_stringKeys(mobile));
      }
      final route = data['route'];
      if (route is String && route.startsWith('/')) {
        web.window.location.hash = '#$route';
      }
      // The iframe is usually unfocused, which pauses Flutter's frames; paint anyway.
      WidgetsBinding.instance.scheduleForcedFrame();
    }.toJS,
  );
  AppEdit.onSelect = (target) => web.window.parent?.postMessage(
    {'type': 'scorenow-mobile-preview-select', ...target}.jsify(),
    web.window.location.origin.toJS,
  );
  web.window.parent?.postMessage(
    {'type': 'scorenow-mobile-preview-ready'}.jsify(),
    web.window.location.origin.toJS,
  );
}

// dartify() returns Map<Object?, Object?>; the config parsers expect String keys.
Map<String, dynamic> _stringKeys(Map<Object?, Object?> map) => {
  for (final entry in map.entries) '${entry.key}': _convert(entry.value),
};

Object? _convert(Object? value) => switch (value) {
  final Map<Object?, Object?> map => _stringKeys(map),
  final List<Object?> list => list.map(_convert).toList(),
  final double number when number == number.roundToDouble() => number.toInt(),
  _ => value,
};

// Requests made with the demo customer's token get sample data; public requests
// (CMS screens, guides, data collections) go to the real API.
class _PreviewClient extends http.BaseClient {
  final _inner = http.Client();

  @override
  Future<http.StreamedResponse> send(http.BaseRequest request) {
    if (request.headers['Authorization'] != 'Bearer preview') {
      return _inner.send(request);
    }
    final body = switch (request.url.path) {
      '/api/dashboard' => _sampleDashboard,
      '/api/reports/options' => _sampleOptions,
      _ => const <String, Object?>{},
    };
    return Future.value(
      http.StreamedResponse(
        Stream.value(utf8.encode(jsonEncode(body))),
        200,
        headers: {'content-type': 'application/json'},
        request: request,
      ),
    );
  }
}

final _sampleDashboard = <String, Object?>{
  'profile': {
    'id': 'preview',
    'name_as_per_pan': 'Priya Sharma',
    'date_of_birth': '1992-04-18',
    'city': 'Bhubaneswar',
    'state': 'Odisha',
    'pan_last4': '123F',
    'kyc_status': 'verified',
  },
  'reports': [
    {
      'request_id': 'preview-cibil',
      'bureau': 'cibil',
      'status': 'completed',
      'requested_at': DateTime.now()
          .subtract(const Duration(days: 3))
          .toIso8601String(),
      'credit_score': 752,
      'score_band': 'Excellent',
      'report_date': DateTime.now()
          .subtract(const Duration(days: 3))
          .toIso8601String()
          .substring(0, 10),
      'total_accounts': 6,
      'active_accounts': 4,
      'overdue_accounts': 0,
      'enquiries_last_6_months': 2,
      'total_outstanding': '245000',
      'payment_months': [
        for (var i = 0; i < 12; i++)
          {'month': 'M${i + 1}', 'late': 0, 'reported': 1},
      ],
      'is_demo': true,
    },
  ],
  'history': [
    {'bureau': 'cibil', 'score': 731, 'date': '2026-09-01'},
    {'bureau': 'cibil', 'score': 744, 'date': '2026-10-01'},
    {'bureau': 'cibil', 'score': 752, 'date': '2026-11-01'},
  ],
};

const _sampleOptions = <String, Object?>{
  'price': 114,
  'paymentsEnabled': false,
  'demoMode': true,
  'bureaus': [
    {'id': 'cibil', 'name': 'TransUnion CIBIL'},
    {'id': 'experian', 'name': 'Experian'},
    {'id': 'equifax', 'name': 'Equifax'},
    {'id': 'crif', 'name': 'CRIF High Mark'},
  ],
};
