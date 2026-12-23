/**
 * Development settings (`ng serve`, `ng build --configuration development`).
 * Production replaces this file with environment.prod.ts (angular.json fileReplacements).
 *
 * Everything here ships to every staff member's browser: never put a secret in it.
 */
export const environment = {
  production: false,
  /** The API origin, without `/api`. The local stack of marocsphere-api listens on 8080. */
  apiUrl: 'http://localhost:8080',
  /** The public site: where a client who signs in here by mistake is sent (D-36). */
  siteUrl: 'http://localhost:4200',
  /** The partner space: where an artisan or a guide who signs in here is sent (D-36). */
  partnerDashUrl: 'http://localhost:4300',
};
