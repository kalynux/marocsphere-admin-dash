# marocsphere-admin-dash: working notes

Angular 22 (browser only, no SSR) · Tailwind 4 · ngx-translate (fr, en; fallback fr) · Node 24 ·
nginx in production. The staff space of MarocSphere, one app for every staff role: SUPER_ADMIN,
ADMIN, ADMIN_DATA (read-only) and SUPPORT, plus DEVELOPER. What a member sees and can do follows
their permissions (`GET /api/account/permissions`), not their role name; the support inbox is
the one exception and belongs to the SUPPORT role. It talks only to
[marocsphere-api](https://github.com/kalynux/marocsphere-api) under `/api/admin`,
`/api/account` and `/api/support`; `docs/admin/` describes every endpoint (start with its `README.md` and
`basics.md`), a copy of the API's folder of the same name: never edit it here, copy it again. Its
`staff-and-permissions.md` lists the permissions and who holds them by default.

Built at Step 4.3 of the restructure. The plan, decisions (D-n, this app's are D-71) and
progress log live in the API repo: `docs/restructure/RESTRUCTURE-PLAN.md`. Ambiguity stops the
work: an unclear business rule goes to the plan's Open questions, not into a guess.

## Commands

```sh
npm ci
npm start                    # ng serve on :4400, against the API on :8080 (environment.ts)
npm test                     # unit tests (Vitest)
npm run typecheck
npm run check:i18n           # fr and en agree, every key the code names exists,
                             # and no key is left unused
npm run knip                 # no unused file, export or dependency (knip.jsonc)
npx ng build                 # production build (environment.prod.ts) in dist/admin-dash/browser
```

The local API: in marocsphere-api, `docker compose -f docker-compose.dev.yml up -d`, then
`run --rm api migrate up` and `run --rm api seed` (needs `SEED_PASSWORD` in its `.env`, and
`http://localhost:4400` in its `CORS_ALLOWED_ORIGINS`). Seed staff `@marocsphere.test`:
`superadmin`, `admin`, `data` (ADMIN_DATA), `support`, `developer`.

## Layout

```
src/app/
├── core/
│   ├── api/        Api (envelope → data, pages → { items, meta }), ApiError, credentials
│   │               interceptor (401 → sign-in, 403 → permissions asked again, 500 → reported)
│   ├── auth/       Session (GET /api/account/me), Access (permissions, can/canAny), guards,
│   │               nav (menu by permission), staff-rules (who may act on which role)
│   ├── errors/     what the code did not expect, told to the team (POST /api/public/error-reports)
│   ├── i18n/       LanguageService (fr/en)
│   ├── models/     account, admin (the API's shapes)
│   └── services/   accounts, staff, operations (bookings, orders, shipments), money
│                   (payments, earnings, payouts), moderation (reviews), listings, reports,
│                   content (landmarks, cooperatives), community (posts, interest groups),
│                   insights (stats, pricing, audit), inbox, notifications, account, platform (what is simulated or turned off)
├── features/       layout (shell), auth (sign-in, forgotten and new password, change of address),
│                   overview (+ the money of a period), accounts, team (+ permission matrix),
│                   inbox, notifications (support agents), bookings, orders, shipments, payments,
│                   earnings, payouts, reports, listings (products and experiences), community
│                   (posts and interest groups), reviews
│                   (+ platform reviews), landmarks, cooperatives, pricing, audit, profile,
│                   not-found
├── testing/        `open(Page, …)`: a page opened by the router, the test playing the API
└── shared/
    ├── ui/         toasts, pipes (mad, num, when, day, duration, label, wait, say, reason), icons
    │               (inline SVG), table roles (a stacked list stays a table for a screen reader),
    │               status badge, pager, states, reason dialog, history, filter chip, photo, copy
    │               button, chat view, charts (bar list, line chart: inline SVG, each with a table
    │               view)
    └── utils/      format (money, dates in Africa/Casablanca), errors, field messages and system
                    reasons (the API's sentences → our keys), paged list, query
                    (filters in the URL), period, status styles, names (Intl), chat thread, link
                    token (what a mail's link carries after its `#`), cooldown
```

## Rules

- **Permissions decide, the API enforces.** Hide a link or a button the member cannot use
  (`access.can('…')`), but never treat that as security: every endpoint checks again. On a `403`
  the interceptor reloads the permissions, since a SUPER_ADMIN may have changed them, and the
  button goes away.
- **Staff act downward only** and never on themselves (`staff-rules.ts`, the API's D-64).
  The matrix PUT sends `{grants, revocations}`; both empty resets to the level's defaults.
- **Money is integer centimes of MAD.** Show it with the `mad` pipe; read an amount field with
  `toCentimes`. Never divide by hand.
- **Times** are UTC from the API, shown in `Africa/Casablanca` (`format.ts`). A plain
  `YYYY-MM-DD` is a calendar day and is never shifted.
- **The session is an httpOnly cookie** (`ms_session`) the page cannot read. The truth is
  `GET /api/account/me`; every request goes `withCredentials`. Only staff enter: clients go to
  the site, artisans and guides to the partner space (`guards.ts`).
- **Filters live in the URL** (`setQuery`, read back as component inputs), so a filtered list
  can be shared and survives a reload.
- **Errors**: read `ApiError.from(err).code` and map it to a translation key (`errorKey`).
- **The API's English sentences are never shown as they are when we know them**: a field's message
  goes through `fieldErrors` and the `say` pipe (`field-message.ts`), what is missing to publish
  through `publish-problems.ts`, a line of an imported file through `import-message.ts`, a reason
  the API wrote itself through the `reason` pipe (`system-reason.ts`). One we do not know is shown
  as it is: add it there, copied from the API's code, with its line in the spec.
- **Lists** work at 360 px: a `table-card` holds the table, which becomes a list of items
  (`@max-2xl:table-stack`, or the width its columns need) when it is too narrow. The name is the
  `cell-title`, the status the `cell-status`, every other cell repeats its heading in
  `[attr.data-label]`, and the page imports `TableRoles`. A new list gets its line in
  `features/lists.spec.ts`.
- **Unexpected errors** go to the team by themselves (`core/errors`): never `catch` one to hide it.
  Nothing is sent from `localhost`.
- **The page's policy** (`Content-Security-Policy`, `deploy/nginx.conf`) lists every address the
  app loads from. A new one is added there in the same release. No inline script. `ng serve` does
  not send it: check on the production build.
- **What the owner turned off** (`GET /api/public/platform`, `disabled`) is hidden from everyone,
  its address included (`featureGuard`). The community is the exception (`COMMUNITY`): only the site
  hides it, staff still see and moderate what is there.
- **Translations**: every visible string is a key in `public/assets/i18n/{fr,en}.json`.
  Keys built at run time (`'ORDER_STATUS.' + status`) are listed in `scripts/check-i18n.mjs`
  (DYNAMIC), so the check sees them: add a new status there too. CI and the Dockerfile run it.
- **Real data only.** No stand-in figures, trends or charts: the overview and the pricing
  chart show what the API returns, a missing month is a gap, and an empty section says so.
- **Charts**: one series in `#257de0`, a recessive grid, a tooltip on hover and focus, and a
  table view on every chart (`shared/ui/charts`).
- **No secret in this repo, which is public.** `src/environments/*.ts` ship to every browser:
  the API URL, the site URL and the partner space URL, nothing else. No `.env` file. No local
  paths or machine names in committed files.
- **Third parties**: no CDN and no hot-linked images. Icons are inline SVG (`shared/ui/icon.ts`);
  fonts are npm `@fontsource` packages imported in `styles.css`.
- **Tailwind 4**: a class used in `@apply` must be declared with `@utility`, not in
  `@layer components`.
- **The "test site" banner** (`shared/ui/test-site-banner.ts`) shows while the API simulates
  payments or shipping (`GET /api/public/platform`, the API's D-73): a preview and a laptop, never
  production. Never switch it with a build flag: the API decides, so it goes by itself at the launch.

## Deploy

`Dockerfile` (Node build, `nginx:alpine` runtime, guard on the production API host,
`HEALTHCHECK /healthz`), `deploy/nginx.conf` (SPA fallback, hashed files cached a year,
`index.html` and translations revalidated, missing files 404, security headers: the policy is
report-only until the steps of `deploy/README.md` are done), `deploy/docker-compose.prod.yml`
(Traefik, `admin.marocsphere.com`, 64 MB) and `deploy/README.md`. `release.yml` pushes
`ghcr.io/<owner>/marocsphere-admin-dash` (`test` from main, `production` and `latest` from
production, `sha-xxxxxxx` always).
