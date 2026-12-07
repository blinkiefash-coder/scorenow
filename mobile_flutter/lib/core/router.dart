import 'package:go_router/go_router.dart';
import 'package:scorenow_mobile/core/app_services.dart';
import 'package:scorenow_mobile/features/admin/admin_accept_screen.dart';
import 'package:scorenow_mobile/features/admin/admin_account_screen.dart';
import 'package:scorenow_mobile/features/admin/admin_analytics_screen.dart';
import 'package:scorenow_mobile/features/admin/admin_crm_screen.dart';
import 'package:scorenow_mobile/features/admin/admin_customers_screen.dart';
import 'package:scorenow_mobile/features/admin/admin_login_screen.dart';
import 'package:scorenow_mobile/features/admin/admin_ops_screen.dart';
import 'package:scorenow_mobile/features/admin/admin_overview_screen.dart';
import 'package:scorenow_mobile/features/admin/admin_partner_screen.dart';
import 'package:scorenow_mobile/features/admin/admin_shell.dart';
import 'package:scorenow_mobile/features/admin/admin_ticket_screen.dart';
import 'package:scorenow_mobile/features/admin/admin_tickets_screen.dart';
import 'package:scorenow_mobile/features/partner/partner_monitor_screen.dart';
import 'package:scorenow_mobile/features/partner/partner_portal_screen.dart';
import 'package:scorenow_mobile/features/assistant/assistant_screen.dart';
import 'package:scorenow_mobile/features/auth/login_screen.dart';
import 'package:scorenow_mobile/features/build_score/build_score_chat_screen.dart';
import 'package:scorenow_mobile/features/build_score/build_score_screen.dart';
import 'package:scorenow_mobile/features/requests/my_requests_screen.dart';
import 'package:scorenow_mobile/features/credit_score/credit_score_screen.dart';
import 'package:scorenow_mobile/features/cms/cms_page_screen.dart';
import 'package:scorenow_mobile/features/credit_cards/credit_cards_screen.dart';
import 'package:scorenow_mobile/features/fixed_deposits/fixed_deposits_screen.dart';
import 'package:scorenow_mobile/features/guides/guide_detail_screen.dart';
import 'package:scorenow_mobile/features/guides/guides_screen.dart';
import 'package:scorenow_mobile/features/home/home_screen.dart';
import 'package:scorenow_mobile/features/landing/landing_page.dart';
import 'package:scorenow_mobile/features/welcome/welcome_screen.dart';
import 'package:scorenow_mobile/features/notifications/notifications_screen.dart';
import 'package:scorenow_mobile/features/products/products_screen.dart';
import 'package:scorenow_mobile/features/payments/my_payments_screen.dart';
import 'package:scorenow_mobile/features/payments/payments_screen.dart';
import 'package:scorenow_mobile/features/profile/profile_screen.dart';
import 'package:scorenow_mobile/features/profile/privacy_screen.dart';
import 'package:scorenow_mobile/features/profile/profile_setup_screen.dart';
import 'package:scorenow_mobile/features/reports/report_detail_screen.dart';
import 'package:scorenow_mobile/features/reports/reports_screen.dart';
import 'package:scorenow_mobile/features/shell/customer_shell.dart';
import 'package:scorenow_mobile/features/support/new_ticket_screen.dart';
import 'package:scorenow_mobile/features/support/support_screen.dart';
import 'package:scorenow_mobile/features/support/ticket_screen.dart';

const _customerTabs = {
  '/home',
  '/credit-score',
  '/build-score',
  '/payments',
  '/profile',
  '/products',
  '/guides',
};

// Mirrors the Expo guards: tabs need a customer session, and the admin panel needs an admin session.
String? _redirect(AppServices services, GoRouterState state) {
  final auth = services.auth;
  if (!auth.ready) return null;
  final path = state.uri.path;

  // After the splash, go straight to the dashboard when signed in, otherwise to login/sign-up.
  if (path == '/' || path == '/login') {
    if (auth.customer != null) return '/home';
    if (path == '/') return '/login';
  }
  if (_customerTabs.contains(path) && auth.customer == null) return '/login';

  if (path.startsWith('/admin') &&
      path != '/admin/login' &&
      path != '/admin/accept') {
    final admin = auth.admin;
    if (admin == null) return '/admin/login';
    final canSeeOverview = admin.role == 'owner' || admin.role == 'manager';
    if (path == '/admin' && !canSeeOverview) {
      if (admin.role == 'partner' || admin.role == 'agent') {
        return '/admin/portal';
      }
      return admin.role == 'analyst' ? '/admin/analytics' : '/admin/tickets';
    }
    if (path == '/admin/monitor' && !canSeeOverview) return '/admin/portal';
  }
  return null;
}

GoRouter createRouter(AppServices services) {
  return GoRouter(
    initialLocation: '/',
    refreshListenable: services.auth,
    redirect: (context, state) => _redirect(services, state),
    routes: [
      GoRoute(path: '/', builder: (context, state) => const WelcomeScreen()),
      GoRoute(
        path: '/explore',
        builder: (context, state) => const GuestHomeScreen(),
      ),
      GoRoute(path: '/login', builder: (context, state) => const LoginScreen()),
      StatefulShellRoute.indexedStack(
        builder: (context, state, navigationShell) =>
            CustomerShell(navigationShell: navigationShell),
        branches: [
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/home',
                builder: (context, state) => const HomeScreen(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/credit-score',
                builder: (context, state) => const CreditScoreScreen(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/build-score',
                builder: (context, state) => const BuildScoreScreen(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/payments',
                builder: (context, state) => const PaymentsScreen(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/profile',
                builder: (context, state) => const ProfileScreen(),
              ),
            ],
          ),
        ],
      ),
      // Products and Learn open from Home as full pages.
      GoRoute(
        path: '/products',
        builder: (context, state) => const ProductsScreen(),
      ),
      GoRoute(
        path: '/guides',
        builder: (context, state) => const GuidesScreen(),
      ),
      GoRoute(
        path: '/my-requests',
        builder: (context, state) => const MyRequestsScreen(),
      ),
      GoRoute(
        path: '/expert-chat',
        builder: (context, state) => const BuildScoreChatScreen(),
      ),
      GoRoute(
        path: '/notifications',
        builder: (context, state) => const NotificationsScreen(),
      ),
      GoRoute(
        path: '/reports',
        builder: (context, state) => const ReportsScreen(),
      ),
      GoRoute(
        path: '/support',
        builder: (context, state) => const SupportScreen(),
      ),
      GoRoute(
        path: '/report/:id',
        builder: (context, state) =>
            ReportDetailScreen(id: state.pathParameters['id']!),
      ),
      GoRoute(
        path: '/new-ticket',
        builder: (context, state) => const NewTicketScreen(),
      ),
      GoRoute(
        path: '/ticket/:id',
        builder: (context, state) =>
            TicketScreen(id: state.pathParameters['id']!),
      ),
      GoRoute(
        path: '/profile-setup',
        builder: (context, state) => const ProfileSetupScreen(),
      ),
      GoRoute(
        path: '/privacy',
        builder: (context, state) => const PrivacyScreen(),
      ),
      GoRoute(
        path: '/my-payments',
        builder: (context, state) => const MyPaymentsScreen(),
      ),
      GoRoute(
        path: '/fixed-deposits',
        builder: (context, state) => const FixedDepositsScreen(),
      ),
      GoRoute(
        path: '/credit-cards',
        builder: (context, state) => const CreditCardsScreen(),
      ),
      GoRoute(
        path: '/guides/:slug',
        builder: (context, state) =>
            GuideDetailScreen(slug: state.pathParameters['slug']!),
      ),
      GoRoute(
        path: '/page/:slug',
        builder: (context, state) =>
            CmsPageScreen(slug: state.pathParameters['slug']!),
      ),
      GoRoute(
        path: '/assistant',
        builder: (context, state) => const AssistantScreen(),
      ),
      GoRoute(
        path: '/admin/login',
        builder: (context, state) => const AdminLoginScreen(),
      ),
      GoRoute(
        path: '/admin/accept',
        builder: (context, state) => const AdminAcceptScreen(),
      ),
      GoRoute(
        path: '/admin/ticket/:id',
        builder: (context, state) =>
            AdminTicketScreen(id: state.pathParameters['id']!),
      ),
      ShellRoute(
        builder: (context, state, child) => AdminShell(child: child),
        routes: [
          GoRoute(
            path: '/admin',
            builder: (context, state) => const AdminOverviewScreen(),
          ),
          GoRoute(
            path: '/admin/crm',
            builder: (context, state) => const AdminCrmScreen(),
          ),
          GoRoute(
            path: '/admin/partners',
            builder: (context, state) => const AdminPartnerScreen(),
          ),
          GoRoute(
            path: '/admin/portal',
            builder: (context, state) => const PartnerPortalScreen(),
          ),
          GoRoute(
            path: '/admin/monitor',
            builder: (context, state) => const PartnerMonitorScreen(),
          ),
          GoRoute(
            path: '/admin/customers',
            builder: (context, state) => const AdminCustomersScreen(),
          ),
          GoRoute(
            path: '/admin/tickets',
            builder: (context, state) => const AdminTicketsScreen(),
          ),
          GoRoute(
            path: '/admin/analytics',
            builder: (context, state) => const AdminAnalyticsScreen(),
          ),
          GoRoute(
            path: '/admin/ops',
            builder: (context, state) => const AdminOpsScreen(),
          ),
          GoRoute(
            path: '/admin/account',
            builder: (context, state) => const AdminAccountScreen(),
          ),
        ],
      ),
    ],
  );
}
