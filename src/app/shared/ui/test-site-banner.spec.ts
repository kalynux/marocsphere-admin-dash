import { isTestSite } from './test-site-banner';

describe('isTestSite', () => {
  it('shows the banner while payments or shipping are simulated', () => {
    expect(isTestSite(['PAYMENTS', 'SHIPPING', 'ASSISTANT', 'EXCHANGE_RATES'])).toBe(true);
    expect(isTestSite(['SHIPPING'])).toBe(true);
    expect(isTestSite(['PAYMENTS'])).toBe(true);
  });

  it('hides it when no money or parcel is simulated', () => {
    expect(isTestSite([])).toBe(false);
    expect(isTestSite(['ASSISTANT', 'EXCHANGE_RATES'])).toBe(false);
  });
});
