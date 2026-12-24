# Deploying marocsphere-admin-dash

The image is built by `.github/workflows/release.yml` and pushed to GHCR. The server only pulls it.

| Branch / tag | Image tags |
|---|---|
| `main` | `test`, `sha-xxxxxxx` |
| `production` | `production`, `latest`, `sha-xxxxxxx` |
| `v*` tag | `<tag>`, `sha-xxxxxxx` |

## Dokploy service

1. Create a **Compose** service, source type **Raw**, and paste `docker-compose.prod.yml`.
2. In the **Environment** tab, set:

   | Variable | Value | Required |
   |---|---|---|
   | `GHCR_OWNER` | the GitHub account that owns the image, lowercase | yes |
   | `ADMIN_DASH_TAG` | `production`, or `sha-xxxxxxx` to pin a build | no (default `production`) |
   | `ADMIN_HOST` | `admin.marocsphere.com` | no |

   No secret is needed: the app holds none. The API URL, the site URL and the partner space URL are in
   `src/environments/environment.prod.ts`, so changing them takes a new image.
3. Nothing to set up for GHCR: the repository and its image are public, so the host pulls
   without a login (checked 2026-12-24).
4. Deploy **without** `--build`.

## DNS

`admin.marocsphere.com` points at the host. If Cloudflare proxies it, set SSL/TLS to
**Full (strict)**. On Flexible, Cloudflare asks over HTTP, Traefik redirects to HTTPS, and the
two loop.

## The API must allow this app

In marocsphere-api's env file:

- `CORS_ALLOWED_ORIGINS` includes `https://admin.marocsphere.com`;
- the session cookie is set for `.marocsphere.com` (marocsphere-api `deploy/README.md`), so the
  browser sends it from this host. Staff sign in here; this app has no sign-up.

## Checking a deploy

```sh
curl -s  https://admin.marocsphere.com/healthz                  # ok
curl -sI http://admin.marocsphere.com/ | head -1                  # 301 → https
curl -sI https://admin.marocsphere.com/bookings | grep -i cache     # no-cache (the app's page)
curl -sI https://admin.marocsphere.com/chunk-missing.js | head -1 # 404, not the page
```

## Rolling back

Put the previous `sha-xxxxxxx` (each release run prints its own in the run summary) in
`ADMIN_DASH_TAG` and deploy again.
