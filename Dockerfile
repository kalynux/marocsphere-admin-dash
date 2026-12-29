# syntax=docker/dockerfile:1
#
# The staff space (admins, data analysts and support agents): a browser-only Angular app, served as static files by
# nginx. Nothing here is rendered on a server: the pages sit behind a sign-in and are not for
# search engines (index.html says noindex).
#
# ⚠ BUILT IN CI, NEVER ON THE HOST. release.yml builds this on GitHub's runners and pushes it to
#   GHCR; Dokploy only pulls (same model as marocsphere-api and marocsphere-landing).
#
# Node 24 is pinned in four places that must agree: here, .nvmrc, package.json `engines`, and
# the workflows.

# ─── Stage 1: dependencies ───────────────────────────────────────────────────
# Split from the build so a source-only change reuses the install layer.
FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
# Exactly the lockfile, and a failure if package.json disagrees with it.
RUN npm ci

# ─── Stage 2: build ──────────────────────────────────────────────────────────
FROM node:24-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# A missing translation shows the raw key to staff; refuse to build one.
RUN node scripts/check-i18n.mjs
# The version told with each error report (src/app/core/errors): `sha-1a2b3c4`, from release.yml.
# Empty for an image built by hand.
ARG RELEASE=""
# The production configuration swaps in src/environments/environment.prod.ts.
RUN npx ng build --configuration production --define "APP_RELEASE='${RELEASE}'"

# ─── CONFIGURATION GUARD ─────────────────────────────────────────────────────
# Prove the bundle was built with environment.prod.ts. A build that skipped the file
# replacement still SUCCEEDS, pointed at http://localhost:8080, and fails only in staff
# browsers. Check for the production host's PRESENCE, not for localhost's absence.
RUN grep -rq "api[.]marocsphere[.]com" dist/admin-dash/browser || ( \
      echo "FATAL: the production API host is not in the browser bundle."; \
      echo "  The production configuration (fileReplacements in angular.json) was not used."; \
      exit 1 )

# ─── NO INLINE SCRIPT ────────────────────────────────────────────────────────
# The Content-Security-Policy of deploy/nginx.conf blocks one, and the app would show without its
# styles. `inlineCritical: false` in angular.json keeps index.html free of it.
RUN ! grep -oE '<script[^>]*>' dist/admin-dash/browser/index.html | grep -v 'src=' || ( \
      echo "FATAL: index.html holds an inline script, which the Content-Security-Policy blocks."; \
      exit 1 )

# ─── Stage 3: serve ──────────────────────────────────────────────────────────
FROM nginx:1.30-alpine AS runtime

# The stock default.conf has no single-page fallback and no cache policy.
RUN rm /etc/nginx/conf.d/default.conf
COPY deploy/nginx.conf /etc/nginx/conf.d/app.conf
COPY --from=build /app/dist/admin-dash/browser /usr/share/nginx/html

EXPOSE 80

# Liveness only: /healthz is answered by nginx itself, without the app or the API.
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -q --spider http://127.0.0.1/healthz || exit 1

CMD ["nginx", "-g", "daemon off;"]
