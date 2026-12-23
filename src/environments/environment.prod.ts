/**
 * Production settings, baked into the bundle at build time (the Dockerfile checks the API host
 * is in it). Changing a value here takes a new image, not a restart.
 *
 * Everything here ships to every staff member's browser: never put a secret in it.
 */
export const environment = {
  production: true,
  apiUrl: 'https://api.marocsphere.com',
  siteUrl: 'https://www.marocsphere.com',
  partnerDashUrl: 'https://partner.marocsphere.com',
};
