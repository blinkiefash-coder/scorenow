import 'package:flutter/material.dart' hide Text;
import 'package:scorenow_mobile/core/app_text.dart';
import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/app_services.dart';
import '../../core/config.dart';
import '../../core/remote_config.dart';
import '../../core/theme.dart';

// Native rendering of the owner's blocks (same block types as the website's custom pages).

const _appRoutes = {
  '/home',
  '/credit-score',
  '/build-score',
  '/payments',
  '/profile',
  '/products',
  '/guides',
  '/my-requests',
  '/expert-chat',
  '/notifications',
  '/reports',
  '/support',
  '/new-ticket',
  '/privacy',
  '/my-payments',
  '/fixed-deposits',
  '/credit-cards',
  '/assistant',
  '/explore',
  '/login',
};
const _tabRoutes = {
  '/home',
  '/credit-score',
  '/build-score',
  '/payments',
  '/profile',
};

// App paths open in the app; other site paths open scorenow.in; http/mailto/tel open externally.
Future<void> openCmsLink(BuildContext context, String link) async {
  final value = link.trim();
  if (value.isEmpty) return;
  if (value.startsWith('/')) {
    final path = Uri.parse(value).path;
    if (path.startsWith('/page/') ||
        path.startsWith('/guides/') ||
        _appRoutes.contains(path)) {
      if (_tabRoutes.contains(path)) {
        context.go(value);
      } else {
        context.push(value);
      }
      return;
    }
    await launchUrl(
      Uri.parse('https://scorenow.in$value'),
      mode: LaunchMode.externalApplication,
    );
    return;
  }
  final uri = Uri.tryParse(value);
  if (uri == null || !{'http', 'https', 'mailto', 'tel'}.contains(uri.scheme)) {
    return;
  }
  await launchUrl(uri, mode: LaunchMode.externalApplication);
}

String cmsImageUrl(String value) {
  if (value.startsWith('/api/')) return '$apiBaseUrl$value';
  return value.startsWith('https://') || value.startsWith('http://')
      ? value
      : '';
}

class CmsBlocksView extends StatelessWidget {
  const CmsBlocksView({super.key, required this.blocks});

  final List<CmsBlock> blocks;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final block in blocks)
          Padding(
            padding: const EdgeInsets.only(bottom: 16),
            child: _block(context, block),
          ),
      ],
    );
  }

  Widget _block(BuildContext context, CmsBlock block) {
    switch (block.type) {
      case 'hero':
        return _Hero(block: block);
      case 'text':
        return _Card(
          children: [
            if (block.prop('heading').isNotEmpty)
              _Heading(block.prop('heading')),
            for (final paragraph in block
                .prop('body')
                .split(RegExp(r'\n{2,}'))
                .where((item) => item.trim().isNotEmpty))
              Padding(
                padding: const EdgeInsets.only(top: 6),
                child: Text(paragraph, style: _bodyStyle),
              ),
          ],
        );
      case 'cards':
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (block.prop('heading').isNotEmpty)
              _Heading(block.prop('heading')),
            for (final item in block.items)
              _ItemCard(
                title: _s(item['title']),
                body: _s(item['body']),
                link: _s(item['href']),
              ),
          ],
        );
      case 'faq':
        return _Card(
          children: [
            if (block.prop('heading').isNotEmpty)
              _Heading(block.prop('heading')),
            for (final item in block.items)
              Theme(
                data: Theme.of(
                  context,
                ).copyWith(dividerColor: Colors.transparent),
                child: ExpansionTile(
                  tilePadding: EdgeInsets.zero,
                  childrenPadding: const EdgeInsets.only(bottom: 10),
                  expandedCrossAxisAlignment: CrossAxisAlignment.start,
                  title: Text(
                    _s(item['q']),
                    style: const TextStyle(
                      fontWeight: FontWeight.w700,
                      color: AppColors.navy,
                    ),
                  ),
                  children: [Text(_s(item['a']), style: _bodyStyle)],
                ),
              ),
          ],
        );
      case 'cta':
        return Container(
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            gradient: LinearGradient(
              colors: [AppColors.blue, AppColors.blueDark],
            ),
            borderRadius: BorderRadius.circular(AppRadius.lg),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                block.prop('title'),
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 18,
                  fontWeight: FontWeight.w800,
                ),
              ),
              if (block.prop('body').isNotEmpty) ...[
                const SizedBox(height: 6),
                Text(
                  block.prop('body'),
                  style: const TextStyle(color: Color(0xDDFFFFFF)),
                ),
              ],
              if (block.prop('label').isNotEmpty) ...[
                const SizedBox(height: 12),
                FilledButton(
                  style: FilledButton.styleFrom(
                    backgroundColor: AppColors.gold,
                    foregroundColor: AppColors.navy,
                    shape: const StadiumBorder(),
                  ),
                  onPressed: () => openCmsLink(context, block.prop('href')),
                  child: Text(block.prop('label')),
                ),
              ],
            ],
          ),
        );
      case 'records':
        return _Records(
          slug: block.prop('collection'),
          heading: block.prop('heading'),
        );
      case 'image':
        final url = cmsImageUrl(block.prop('src'));
        if (url.isEmpty) return const SizedBox.shrink();
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(AppRadius.md),
              child: Image.network(
                url,
                fit: BoxFit.cover,
                semanticLabel: block.prop('alt'),
                errorBuilder: (_, _, _) => const SizedBox.shrink(),
              ),
            ),
            if (block.prop('caption').isNotEmpty)
              Padding(
                padding: const EdgeInsets.only(top: 6),
                child: Text(
                  block.prop('caption'),
                  style: const TextStyle(color: AppColors.muted, fontSize: 12),
                ),
              ),
          ],
        );
      default:
        return const SizedBox.shrink();
    }
  }
}

String _s(Object? value) => value is String ? value : '';
const _bodyStyle = TextStyle(color: AppColors.muted, height: 1.45);

class _Heading extends StatelessWidget {
  const _Heading(this.text);

  final String text;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: 8),
    child: Text(
      text,
      style: const TextStyle(
        color: AppColors.navy,
        fontSize: 18,
        fontWeight: FontWeight.w800,
      ),
    ),
  );
}

class _Card extends StatelessWidget {
  const _Card({required this.children});

  final List<Widget> children;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.all(16),
    decoration: BoxDecoration(
      color: AppColors.card,
      borderRadius: BorderRadius.circular(AppRadius.md),
      border: Border.all(color: AppColors.cardBorder),
      boxShadow: AppShadow.card,
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: children,
    ),
  );
}

class _Hero extends StatelessWidget {
  const _Hero({required this.block});

  final CmsBlock block;

  @override
  Widget build(BuildContext context) {
    final image = cmsImageUrl(block.prop('image'));
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: AppColors.sky,
        borderRadius: BorderRadius.circular(AppRadius.lg),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            block.prop('title'),
            style: const TextStyle(
              color: AppColors.navy,
              fontSize: 24,
              fontWeight: FontWeight.w800,
            ),
          ),
          if (block.prop('subtitle').isNotEmpty) ...[
            const SizedBox(height: 8),
            Text(block.prop('subtitle'), style: _bodyStyle),
          ],
          if (block.prop('ctaLabel').isNotEmpty) ...[
            const SizedBox(height: 14),
            FilledButton(
              style: FilledButton.styleFrom(
                backgroundColor: AppColors.blue,
                shape: const StadiumBorder(),
              ),
              onPressed: () => openCmsLink(context, block.prop('ctaHref')),
              child: Text(block.prop('ctaLabel')),
            ),
          ],
          if (image.isNotEmpty) ...[
            const SizedBox(height: 14),
            ClipRRect(
              borderRadius: BorderRadius.circular(AppRadius.md),
              child: Image.network(
                image,
                errorBuilder: (_, _, _) => const SizedBox.shrink(),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _ItemCard extends StatelessWidget {
  const _ItemCard({
    required this.title,
    required this.body,
    required this.link,
    this.image = '',
  });

  final String title;
  final String body;
  final String link;
  final String image;

  @override
  Widget build(BuildContext context) {
    final imageUrl = cmsImageUrl(image);
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Material(
        color: AppColors.card,
        borderRadius: BorderRadius.circular(AppRadius.md),
        child: InkWell(
          borderRadius: BorderRadius.circular(AppRadius.md),
          onTap: link.isEmpty ? null : () => openCmsLink(context, link),
          child: Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(AppRadius.md),
              border: Border.all(color: AppColors.cardBorder),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (imageUrl.isNotEmpty) ...[
                  ClipRRect(
                    borderRadius: BorderRadius.circular(AppRadius.sm),
                    child: Image.network(
                      imageUrl,
                      height: 120,
                      width: double.infinity,
                      fit: BoxFit.cover,
                      errorBuilder: (_, _, _) => const SizedBox.shrink(),
                    ),
                  ),
                  const SizedBox(height: 10),
                ],
                if (title.isNotEmpty)
                  Text(
                    title,
                    style: const TextStyle(
                      color: AppColors.navy,
                      fontWeight: FontWeight.w800,
                      fontSize: 15,
                    ),
                  ),
                if (body.isNotEmpty) ...[
                  const SizedBox(height: 4),
                  Text(body, style: _bodyStyle),
                ],
                if (link.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  Text(
                    'Learn more →',
                    style: TextStyle(
                      color: AppColors.blue,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

// Items from an owner-made data collection (GET /api/data/<slug>).
class _Records extends StatefulWidget {
  const _Records({required this.slug, required this.heading});

  final String slug;
  final String heading;

  @override
  State<_Records> createState() => _RecordsState();
}

class _RecordsState extends State<_Records> {
  List<Map<String, dynamic>> _items = const [];
  bool _requested = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_requested) return;
    _requested = true;
    _load(AppScope.of(context));
  }

  Future<void> _load(AppServices services) async {
    if (!RegExp(r'^[a-z][a-z0-9_]{1,39}$').hasMatch(widget.slug)) return;
    try {
      final body = await services.api.request('GET', '/api/data/${widget.slug}');
      final items = body['items'];
      if (!mounted || items is! List) return;
      setState(
        () => _items = items.whereType<Map<String, dynamic>>().toList(),
      );
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    if (_items.isEmpty) return const SizedBox.shrink();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (widget.heading.isNotEmpty) _Heading(widget.heading),
        for (final item in _items) _record(item),
      ],
    );
  }

  // Same field picking as the website: title-like key for the heading, link/image keys by name.
  Widget _record(Map<String, dynamic> item) {
    final entries = item.entries
        .where(
          (entry) =>
              entry.key != 'id' &&
              ((entry.value is String && (entry.value as String).isNotEmpty) ||
                  entry.value is num),
        )
        .map((entry) => MapEntry(entry.key, '${entry.value}'))
        .toList();
    MapEntry<String, String>? find(
      bool Function(MapEntry<String, String>) test,
    ) {
      for (final entry in entries) {
        if (test(entry)) return entry;
      }
      return null;
    }

    final image = find(
      (entry) => RegExp(
        r'image|photo|logo|icon',
        caseSensitive: false,
      ).hasMatch(entry.key),
    );
    final link = find(
      (entry) =>
          entry != image &&
          RegExp(r'link|url|href', caseSensitive: false).hasMatch(entry.key),
    );
    final others = entries
        .where((entry) => entry != image && entry != link)
        .toList();
    MapEntry<String, String>? title;
    for (final entry in others) {
      if (RegExp(
        r'^(title|name|heading)$',
        caseSensitive: false,
      ).hasMatch(entry.key)) {
        title = entry;
        break;
      }
    }
    title ??= others.isEmpty ? null : others.first;
    final rest = others.where((entry) => entry != title).map((e) => e.value);
    return _ItemCard(
      title: title?.value ?? '',
      body: rest.join('\n'),
      link: link?.value ?? '',
      image: image?.value ?? '',
    );
  }
}
