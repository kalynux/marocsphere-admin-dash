# marocsphere-admin-dash

The staff space of MarocSphere: one app for super admins, admins, data analysts and support
agents. Each member sees what their permissions allow.

- **People**: clients, artisans, guides and DMCs (create, edit, suspend, close; guide
  certification; an address confirmed by hand), and the team (staff accounts and each member's
  permission matrix).
- **Operations**: bookings (cancel, refund), orders (cancel, refund), shipments.
- **Money**: payments, earnings due, payouts (prepare, mark paid or failed).
- **Moderation**: reports (one case per reported item, with its decisions), products and
  experiences (hide with a reason, show again), reviews of providers, reviews of the platform.
- **Content**: landmarks (with CSV import), cooperatives (merge duplicates).
- **Insights**: platform figures and the money of a period, price predictions, the audit log.
- **Support**: the shared inbox and its notifications, for support agents.

Angular 22 (browser only), Tailwind 4, French and English. It calls
[marocsphere-api](https://github.com/kalynux/marocsphere-api).

## Run it locally

Needs Node 24 (`.nvmrc`) and the API running on `http://localhost:8080`, with
`http://localhost:4400` in its `CORS_ALLOWED_ORIGINS` (see marocsphere-api's README).

```sh
npm ci
npm start            # http://localhost:4400
```

## Checks

```sh
npm run typecheck
npm run check:i18n
npm run knip
npm test
npx ng build
```

## Deploy

See [deploy/README.md](deploy/README.md).
