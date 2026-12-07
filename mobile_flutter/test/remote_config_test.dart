import 'package:flutter_test/flutter_test.dart';
import 'package:scorenow_mobile/core/remote_config.dart';

void main() {
  test('compareVersions orders dotted versions numerically', () {
    expect(compareVersions('1.2.0', '1.10.0'), lessThan(0));
    expect(compareVersions('2.0.0+15', '2.0'), 0);
    expect(compareVersions('1.0.1', '1.0.0'), greaterThan(0));
  });

  test('MobileConfig.fromJson reads owner settings and hides unpublished screens', () {
    final config = MobileConfig.fromJson({
      'maintenance': {'enabled': true, 'message': 'Back at 6'},
      'update': {'minVersion': '1.1.0'},
      'contact': {'phone': '+91 90000 00000'},
      'home': [
        {'id': 'a', 'builtin': 'offers', 'hidden': true},
        {
          'id': 'b',
          'builtin': '',
          'title': 'Festive',
          'blocks': [
            {'id': 'x', 'type': 'text', 'props': {'body': 'Hi'}},
          ],
        },
      ],
      'quickActions': [
        {'label': 'Cards', 'icon': 'card', 'link': '/credit-cards'},
      ],
      'pages': [
        {'slug': 'diwali', 'title': 'Diwali', 'published': true, 'blocks': []},
        {'slug': 'draft', 'title': 'Draft', 'published': false, 'blocks': []},
      ],
      'unknown': 5,
    });
    expect(config.maintenanceEnabled, isTrue);
    expect(config.maintenanceMessage, 'Back at 6');
    expect(config.minVersion, '1.1.0');
    expect(config.home.first.hidden, isTrue);
    expect(config.home.last.blocks.single.prop('body'), 'Hi');
    expect(config.quickActions.single.icon, 'card');
    expect(config.page('diwali')?.title, 'Diwali');
    expect(config.page('draft'), isNull);
  });

  test('MobileConfig.fromJson tolerates malformed input', () {
    final config = MobileConfig.fromJson({'home': 'x', 'pages': [1, null]});
    expect(config.home, isEmpty);
    expect(config.pages, isEmpty);
  });
}
