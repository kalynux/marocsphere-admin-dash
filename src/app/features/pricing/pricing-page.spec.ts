import { Type } from '@angular/core';
import { open } from '../../testing/page';
import { PricingPage, pricingProblem } from './pricing-page';

describe('pricingProblem', () => {
  it('stops what the API would refuse', () => {
    const f = { from: '2027-01', to: '2027-12', reference: '120' };
    expect(pricingProblem(f)).toBeNull();
    expect(pricingProblem({ ...f, reference: '' })).toBeNull();
    expect(pricingProblem({ ...f, to: '2026-12' })).toBe('order');
    expect(pricingProblem({ ...f, to: '2029-12' })).toBeNull();
    expect(pricingProblem({ ...f, to: '2030-01' })).toBe('length');
    expect(pricingProblem({ ...f, reference: 'abc' })).toBe('reference');
  });
});

describe('the price predictions', () => {
  it('draws the months, says how sure they are and leaves the missing ones empty', async () => {
    const page = await open(PricingPage as Type<unknown>, { path: 'pricing', permissions: ['PRICING_VIEW'] });
    await page.answer('GET', '/admin/pricing/cities', ['Marrakech']);
    await page.answer('GET', '/admin/pricing/categories', [{ name: 'Transport', items: ['Taxi'] }]);
    await page.answer('GET', '/admin/pricing/tiers', ['Standard', 'Luxury']);
    await page.click('Show');
    const asked = await page.answer('GET', '/admin/pricing/evolution', {
      city: 'Marrakech',
      category: 'Transport',
      item: 'Taxi',
      tier: 'Standard',
      referencePrice: 12000,
      currency: 'MAD',
      months: [
        { month: '2027-01', price: 13000, confidence: 0.71, region: 'Marrakech-Safi' },
        { month: '2027-02', price: null, confidence: null, region: null },
        { month: '2027-03', price: 12500, confidence: 0.9, region: 'Marrakech-Safi' },
      ],
    });
    expect(asked.params.get('referencePrice')).toBe('12000');
    expect(page.text).toContain('Confidence of the model: 71 to 90% depending on the month');
    expect(page.text).toContain('region: Marrakech-Safi');
    expect(page.text).toContain('1 months without a prediction');
  });
});
