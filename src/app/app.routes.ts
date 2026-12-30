import { Routes } from '@angular/router';
import { featureGuard, guestGuard, permissionGuard, staffGuard, supportGuard } from '@core/auth/guards';
import { TEAM_VIEW } from '@core/auth/nav';

export const routes: Routes = [
  { path: 'login', canActivate: [guestGuard], loadComponent: () => import('./features/auth/login-page').then((m) => m.LoginPage) },
  { path: 'forgot-password', loadComponent: () => import('./features/auth/forgot-password-page').then((m) => m.ForgotPasswordPage) },
  // The next two are written in the API's mails: never rename them. Open to signed-in people too.
  { path: 'reset-password', loadComponent: () => import('./features/auth/reset-password-page').then((m) => m.ResetPasswordPage) },
  { path: 'change-email', loadComponent: () => import('./features/auth/change-email-page').then((m) => m.ChangeEmailPage) },
  {
    path: '',
    canActivate: [staffGuard],
    loadComponent: () => import('./features/layout/shell').then((m) => m.Shell),
    children: [
      { path: '', loadComponent: () => import('./features/overview/overview-page').then((m) => m.OverviewPage) },
      { path: 'notifications', canActivate: [supportGuard], loadComponent: () => import('./features/notifications/notifications-page').then((m) => m.NotificationsPage) },
      { path: 'inbox', canActivate: [supportGuard], loadComponent: () => import('./features/inbox/inbox-page').then((m) => m.InboxPage) },

      { path: 'accounts', pathMatch: 'full', redirectTo: 'accounts/clients' },
      {
        path: 'accounts/:kind',
        canActivate: [permissionGuard('ACCOUNTS_VIEW')],
        loadComponent: () => import('./features/accounts/accounts-page').then((m) => m.AccountsPage),
      },
      {
        path: 'accounts/:kind/new',
        canActivate: [permissionGuard('ACCOUNTS_EDIT')],
        loadComponent: () => import('./features/accounts/account-page').then((m) => m.AccountPage),
      },
      {
        path: 'accounts/:kind/:id',
        canActivate: [permissionGuard('ACCOUNTS_VIEW')],
        loadComponent: () => import('./features/accounts/account-page').then((m) => m.AccountPage),
      },

      { path: 'team', canActivate: [permissionGuard(...TEAM_VIEW)], loadComponent: () => import('./features/team/team-page').then((m) => m.TeamPage) },
      {
        path: 'team/new',
        canActivate: [permissionGuard('SUPPORT_STAFF_EDIT', 'DATA_STAFF_EDIT', 'ADMIN_STAFF_EDIT', 'SUPER_ADMIN_STAFF_CREATE')],
        loadComponent: () => import('./features/team/member-new-page').then((m) => m.MemberNewPage),
      },
      { path: 'team/:id', canActivate: [permissionGuard(...TEAM_VIEW)], loadComponent: () => import('./features/team/member-page').then((m) => m.MemberPage) },
      {
        path: 'team/:id/permissions',
        canActivate: [permissionGuard('PERMISSIONS_VIEW')],
        loadComponent: () => import('./features/team/permissions-page').then((m) => m.PermissionsPage),
      },

      { path: 'bookings', canActivate: [permissionGuard('BOOKINGS_VIEW')], loadComponent: () => import('./features/bookings/bookings-page').then((m) => m.BookingsPage) },
      { path: 'bookings/:id', canActivate: [permissionGuard('BOOKINGS_VIEW')], loadComponent: () => import('./features/bookings/booking-page').then((m) => m.BookingPage) },
      { path: 'orders', canActivate: [permissionGuard('ORDERS_VIEW')], loadComponent: () => import('./features/orders/orders-page').then((m) => m.OrdersPage) },
      { path: 'orders/:id', canActivate: [permissionGuard('ORDERS_VIEW')], loadComponent: () => import('./features/orders/order-page').then((m) => m.OrderPage) },
      { path: 'shipments', canActivate: [permissionGuard('ORDERS_VIEW')], loadComponent: () => import('./features/shipments/shipments-page').then((m) => m.ShipmentsPage) },
      { path: 'shipments/:id', canActivate: [permissionGuard('ORDERS_VIEW')], loadComponent: () => import('./features/shipments/shipment-page').then((m) => m.ShipmentPage) },

      { path: 'payments', canActivate: [permissionGuard('PAYMENTS_VIEW')], loadComponent: () => import('./features/payments/payments-page').then((m) => m.PaymentsPage) },
      { path: 'payments/:id', canActivate: [permissionGuard('PAYMENTS_VIEW')], loadComponent: () => import('./features/payments/payment-page').then((m) => m.PaymentPage) },
      { path: 'earnings', canActivate: [permissionGuard('EARNINGS_VIEW')], loadComponent: () => import('./features/earnings/earnings-page').then((m) => m.EarningsPage) },
      { path: 'payouts', canActivate: [permissionGuard('PAYOUTS_VIEW')], loadComponent: () => import('./features/payouts/payouts-page').then((m) => m.PayoutsPage) },
      { path: 'payouts/:id', canActivate: [permissionGuard('PAYOUTS_VIEW')], loadComponent: () => import('./features/payouts/payout-page').then((m) => m.PayoutPage) },

      { path: 'reports', canActivate: [permissionGuard('REPORTS_VIEW')], loadComponent: () => import('./features/reports/reports-page').then((m) => m.ReportsPage) },
      { path: 'reports/:id', canActivate: [permissionGuard('REPORTS_VIEW')], loadComponent: () => import('./features/reports/report-page').then((m) => m.ReportPage) },
      ...(['products', 'experiences'] as const).flatMap((kind) => [
        { path: kind, data: { kind }, canActivate: [permissionGuard('CATALOG_VIEW')], loadComponent: () => import('./features/listings/listings-page').then((m) => m.ListingsPage) },
        { path: `${kind}/:id`, data: { kind }, canActivate: [permissionGuard('CATALOG_VIEW')], loadComponent: () => import('./features/listings/listing-page').then((m) => m.ListingPage) },
      ]),
      { path: 'posts', canActivate: [permissionGuard('COMMUNITY_VIEW')], loadComponent: () => import('./features/community/posts-page').then((m) => m.PostsPage) },
      { path: 'posts/:id', canActivate: [permissionGuard('COMMUNITY_VIEW')], loadComponent: () => import('./features/community/post-page').then((m) => m.PostPage) },
      { path: 'trips', canActivate: [permissionGuard('COMMUNITY_VIEW')], loadComponent: () => import('./features/community/trips-page').then((m) => m.TripsPage) },
      { path: 'trips/:id', canActivate: [permissionGuard('COMMUNITY_VIEW')], loadComponent: () => import('./features/community/trip-page').then((m) => m.TripPage) },
      { path: 'passports', canActivate: [permissionGuard('COOPERATIVES_VIEW')], loadComponent: () => import('./features/passports/passports-page').then((m) => m.PassportsPage) },
      { path: 'passports/new', canActivate: [permissionGuard('COOPERATIVES_EDIT')], loadComponent: () => import('./features/passports/passport-page').then((m) => m.PassportPage) },
      { path: 'passports/:id', canActivate: [permissionGuard('COOPERATIVES_VIEW')], loadComponent: () => import('./features/passports/passport-page').then((m) => m.PassportPage) },
      { path: 'partners', canActivate: [permissionGuard('COOPERATIVES_VIEW')], loadComponent: () => import('./features/network/partners-page').then((m) => m.PartnersPage) },
      { path: 'partners/results', canActivate: [permissionGuard('COOPERATIVES_VIEW')], loadComponent: () => import('./features/network/results-page').then((m) => m.ResultsPage) },
      { path: 'partners/new', canActivate: [permissionGuard('COOPERATIVES_EDIT')], loadComponent: () => import('./features/network/partner-page').then((m) => m.PartnerPage) },
      { path: 'partners/:id', canActivate: [permissionGuard('COOPERATIVES_VIEW')], loadComponent: () => import('./features/network/partner-page').then((m) => m.PartnerPage) },
      { path: 'departures', canActivate: [permissionGuard('COMMUNITY_VIEW')], loadComponent: () => import('./features/departures/departures-page').then((m) => m.DeparturesPage) },
      { path: 'departures/new', canActivate: [permissionGuard('COOPERATIVES_EDIT')], loadComponent: () => import('./features/departures/new-departure-page').then((m) => m.NewDeparturePage) },
      { path: 'departures/:id', canActivate: [permissionGuard('COMMUNITY_VIEW')], loadComponent: () => import('./features/departures/departure-page').then((m) => m.DeparturePage) },
      { path: 'reviews', canActivate: [permissionGuard('REVIEWS_VIEW')], loadComponent: () => import('./features/reviews/reviews-page').then((m) => m.ReviewsPage) },
      { path: 'reviews/:id', canActivate: [permissionGuard('REVIEWS_VIEW')], loadComponent: () => import('./features/reviews/review-page').then((m) => m.ReviewPage) },
      {
        path: 'platform-reviews',
        canActivate: [permissionGuard('PLATFORM_REVIEWS_MODERATE')],
        loadComponent: () => import('./features/reviews/platform-reviews-page').then((m) => m.PlatformReviewsPage),
      },

      { path: 'landmarks', canActivate: [permissionGuard('LANDMARKS_VIEW')], loadComponent: () => import('./features/landmarks/landmarks-page').then((m) => m.LandmarksPage) },
      { path: 'landmarks/new', canActivate: [permissionGuard('LANDMARKS_EDIT')], loadComponent: () => import('./features/landmarks/landmark-page').then((m) => m.LandmarkPage) },
      { path: 'landmarks/:id', canActivate: [permissionGuard('LANDMARKS_VIEW')], loadComponent: () => import('./features/landmarks/landmark-page').then((m) => m.LandmarkPage) },
      {
        path: 'cooperatives',
        canActivate: [permissionGuard('COOPERATIVES_VIEW')],
        loadComponent: () => import('./features/cooperatives/cooperatives-page').then((m) => m.CooperativesPage),
      },
      {
        path: 'cooperatives/:id',
        canActivate: [permissionGuard('COOPERATIVES_VIEW')],
        loadComponent: () => import('./features/cooperatives/cooperative-page').then((m) => m.CooperativePage),
      },

      { path: 'groups', canActivate: [permissionGuard('COMMUNITY_VIEW')], loadComponent: () => import('./features/community/groups-page').then((m) => m.GroupsPage) },
      { path: 'groups/new', canActivate: [permissionGuard('COMMUNITY_GROUPS_EDIT')], loadComponent: () => import('./features/community/group-page').then((m) => m.GroupPage) },
      { path: 'groups/:id', canActivate: [permissionGuard('COMMUNITY_VIEW')], loadComponent: () => import('./features/community/group-page').then((m) => m.GroupPage) },

      { path: 'pricing', canActivate: [permissionGuard('PRICING_VIEW'), featureGuard('PRICE_PREDICTIONS')], loadComponent: () => import('./features/pricing/pricing-page').then((m) => m.PricingPage) },
      { path: 'audit', canActivate: [permissionGuard('AUDIT_VIEW')], loadComponent: () => import('./features/audit/audit-page').then((m) => m.AuditPage) },
      { path: 'profile', loadComponent: () => import('./features/profile/profile-page').then((m) => m.ProfilePage) },
      { path: '**', loadComponent: () => import('./features/not-found/not-found-page').then((m) => m.NotFoundPage) },
    ],
  },
];
