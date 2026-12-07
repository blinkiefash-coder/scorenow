import 'package:flutter/material.dart';

import '../../core/app_services.dart';
import '../../widgets/app_scaffold.dart';
import '../../widgets/feedback_widgets.dart';
import 'cms_blocks.dart';

// An app screen the owner built in superadmin → Mobile app → App screens (opened at /page/<slug>).
class CmsPageScreen extends StatelessWidget {
  const CmsPageScreen({super.key, required this.slug});

  final String slug;

  @override
  Widget build(BuildContext context) {
    final remote = AppScope.of(context).remoteConfig;
    return ListenableBuilder(
      listenable: remote,
      builder: (context, _) {
        final page = remote.config.page(slug);
        if (page == null) {
          return const ModalPage(
            title: 'ScoreNow',
            children: [
              EmptyState(
                title: 'Page not available',
                text: 'This page may have moved. Please check back later.',
              ),
            ],
          );
        }
        return ModalPage(
          title: page.title,
          children: [CmsBlocksView(blocks: page.blocks)],
        );
      },
    );
  }
}
