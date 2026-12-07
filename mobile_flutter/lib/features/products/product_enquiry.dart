import 'package:flutter/material.dart' hide Text;
import 'package:scorenow_mobile/core/app_text.dart';
import 'package:scorenow_mobile/core/api.dart';
import 'package:scorenow_mobile/core/app_services.dart';
import 'package:scorenow_mobile/core/theme.dart';
import 'package:go_router/go_router.dart';

enum ProductCategory { loan, card, fd }

// Asks the customer to confirm, then sends the eligibility request to the admin team's lead desk.
Future<void> requestEligibility(
  BuildContext context, {
  required ProductCategory category,
  required String provider,
  required String name,
}) async {
  final confirmed = await showModalBottomSheet<bool>(
    context: context,
    backgroundColor: Colors.white,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
    ),
    builder: (sheetContext) => SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 20, 20, 16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Center(
              child: Container(
                width: 40,
                height: 4,
                decoration: BoxDecoration(
                  color: AppColors.line,
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
            ),
            const SizedBox(height: 18),
            Icon(
              Icons.fact_check_rounded,
              color: AppColors.blue,
              size: 40,
            ),
            const SizedBox(height: 10),
            Text(
              'Check eligibility for $name',
              textAlign: TextAlign.center,
              style: const TextStyle(
                color: AppColors.navy,
                fontSize: 17,
                fontWeight: FontWeight.w800,
              ),
            ),
            const SizedBox(height: 6),
            Text(
              'We will share your request with our team. An expert reviews your credit profile for $provider and contacts you with the next steps.',
              textAlign: TextAlign.center,
              style: const TextStyle(
                color: AppColors.muted,
                fontSize: 13,
                height: 1.4,
              ),
            ),
            const SizedBox(height: 18),
            FilledButton(
              style: FilledButton.styleFrom(
                minimumSize: const Size.fromHeight(48),
                shape: const StadiumBorder(),
              ),
              onPressed: () => Navigator.of(sheetContext).pop(true),
              child: const Text('Send request'),
            ),
            TextButton(
              onPressed: () => Navigator.of(sheetContext).pop(false),
              child: const Text('Cancel'),
            ),
          ],
        ),
      ),
    ),
  );
  if (confirmed != true || !context.mounted) return;

  final services = AppScope.of(context);
  final messenger = ScaffoldMessenger.of(context);
  messenger.showSnackBar(
    const SnackBar(content: Text('Sending your request…')),
  );
  try {
    final data = await services.api.request(
      'POST',
      '/api/product-enquiries',
      token: services.auth.customer?.token,
      body: {'category': category.name, 'provider': provider, 'name': name},
    );
    messenger.hideCurrentSnackBar();
    if (!context.mounted) return;
    final track = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Request sent'),
        content: Text(
          data['message'] as String? ??
              'Our team will check your eligibility and contact you.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(false),
            child: const Text('OK'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: const Text('Track request'),
          ),
        ],
      ),
    );
    if (track == true && context.mounted) context.push('/my-requests');
  } on ApiException catch (caught) {
    messenger.hideCurrentSnackBar();
    messenger.showSnackBar(SnackBar(content: Text(caught.message)));
  } catch (_) {
    messenger.hideCurrentSnackBar();
    messenger.showSnackBar(
      const SnackBar(content: Text('Unable to send your request. Try again.')),
    );
  }
}
