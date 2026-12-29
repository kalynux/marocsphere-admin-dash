import { isTestSite } from './test-site-banner';

describe('isTestSite', () => {
  it('shows the banner while payments or shipping are simulated', () => {
    expect(isTestSite(new Set(['PAYMENTS', 'SHIPPING', 'ASSISTANT', 'EXCHANGE_RATES']))).toBe(true);
    expect(isTestSite(new Set(['SHIPPING']))).toBe(true);
    expect(isTestSite(new Set(['PAYMENTS']))).toBe(true);
  });

  it('hides it when no money or parcel is simulated', () => {
    expect(isTestSite(new Set())).toBe(false);
    expect(isTestSite(new Set(['ASSISTANT', 'EXCHANGE_RATES']))).toBe(false);
  });
});
