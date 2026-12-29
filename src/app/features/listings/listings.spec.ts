import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
import fr from '../../../../public/assets/i18n/fr.json';
import { Opened, open } from '../../testing/page';
import { ListingPage } from './listing-page';
import { ListingsPage } from './listings-page';

const size = (width: number) => ({ url: `https://img.test/${width}.webp`, width, height: width });
const SIZES = { card: size(480), page: size(960), full: size(960) };

const product = (change: Record<string, unknown> = {}) => ({
  id: 'p1',
  name: 'Safi tagine',
  description: 'Glazed clay',
  category: 'POTTERY_CERAMICS',
  materials: ['clay'],
  manufacturingProcess: null,
  status: 'PUBLISHED',
  publishedAt: '2026-12-20T09:30:00Z',
  onMarketplace: true,
  artisanEnabled: true,
  hiddenAt: null,
  hiddenReason: null,
  hiddenBy: null,
  sale: {
    enabled: true,
    price: 35000,
    stock: 3,
    weightGrams: 2500,
    lengthCm: 30,
    widthCm: 30,
    heightCm: 25,
    customs: { hsCode: '691200', description: 'Clay tagine', material: 'Clay', countryOfOrigin: 'MA' },
  },
  workshop: null,
  images: [{ id: 'i1', url: 'https://img.test/960.webp', cover: true, sizes: SIZES }],
  coverUrl: 'https://img.test/960.webp',
  coverSizes: SIZES,
  sustainability: null,
  publishProblems: [],
  artisan: { id: 'a1', firstName: 'Fatima', lastName: 'Alaoui', city: 'Safi', cooperativeName: null },
  createdAt: '2026-12-19T09:30:00Z',
  updatedAt: '2026-12-20T09:30:00Z',
  deletedAt: null,
  ...change,
});

const experience = (change: Record<string, unknown> = {}) => ({
  id: 'e1',
  title: 'A walk in the medina',
  description: 'Two hours on foot',
  category: 'CULTURAL',
  city: 'Fès',
  meetingPoint: 'Bab Boujloud',
  durationMinutes: 120,
  languages: ['fr', 'en'],
  included: ['Tea'],
  notIncluded: [],
  program: null,
  maxParticipants: 8,
  pricePerPerson: 20000,
  minNoticeHours: 24,
  status: 'PUBLISHED',
  publishedAt: '2026-12-20T09:30:00Z',
  onMarketplace: false,
  guideListed: false,
  hiddenAt: null,
  hiddenReason: null,
  hiddenBy: null,
  images: [],
  coverUrl: null,
  coverSizes: null,
  publishProblems: [],
  guide: { id: 'g1', firstName: 'Omar', lastName: 'Idrissi', city: 'Fès', ratingAverage: 4.5, ratingCount: 2 },
  bookingsCount: 3,
  createdAt: '2026-12-19T09:30:00Z',
  updatedAt: '2026-12-20T09:30:00Z',
  deletedAt: null,
  ...change,
});

describe('the products and the experiences, for staff', () => {
  // The kind is in the route's data in the app; here in its path, which the page reads the same way.
  const list = (kind: string, query = '') => open(ListingsPage as Type<unknown>, { path: ':kind', at: `/${kind}${query}`, permissions: ['CATALOG_VIEW'] });

  it('lists the products with the filters of the address', async () => {
    const page = await list('products', '?hidden=true&artisanId=a1&q=tagine');
    const asked = await page.answer('GET', '/admin/products', [product({ hiddenAt: '2026-12-21T10:00:00Z', onMarketplace: false })], 1);
    expect(asked.params.get('hidden')).toBe('true');
    expect(asked.params.get('artisanId')).toBe('a1');
    expect(asked.params.get('q')).toBe('tagine');
    expect(page.text).toContain('Safi tagine');
    expect(page.text).toContain('Fatima Alaoui');
    // The two sizes of the same width are given once.
    expect(page.element.querySelector('img')?.getAttribute('srcset')).toBe('https://img.test/480.webp 480w, https://img.test/960.webp 960w');
    expect(page.element.querySelector('app-listing-state')?.textContent).toContain('Hidden');
  });

  it('says why a published experience is not on the site, and that nothing matches', async () => {
    const page = await list('experiences', '?guideId=g1');
    const asked = await page.answer('GET', '/admin/experiences', [experience()], 1);
    expect(asked.params.get('guideId')).toBe('g1');
    expect(page.text).toContain('Guide not shown');

    await page.type('category', 'NATURE');
    await page.answer('GET', '/admin/experiences', [], 0);
    expect(page.text).toContain('Nothing matches these filters.');
  });
});

describe('one product or experience, for staff', () => {
  const show = (kind: string, id: string, permissions: string[]): Promise<Opened> =>
    open(ListingPage as Type<unknown>, { path: ':kind/:id', at: `/${kind}/${id}`, permissions });

  it('shows everything, the customs data too, and no button without the permission', async () => {
    const page = await show('products', 'p1', ['CATALOG_VIEW']);
    await page.answer('GET', '/admin/products/p1', product());
    for (const text of ['Glazed clay', '350 MAD', '2,500 g', '691200', 'Clay tagine', 'Morocco', 'On the site now']) expect(page.text).toContain(text);
    expect(page.controls('Hide')).toHaveLength(0);
    expect(page.controls('Open the account')).toHaveLength(0);
  });

  it('says what is missing to publish it in the language of the page, not in the words of the API', async () => {
    const page = await show('products', 'p1', ['CATALOG_VIEW']);
    const publishProblems = ['Enable the sale, the workshop, or both', 'Give the HS code to ship the product abroad', 'Something new'];
    await page.answer('GET', '/admin/products/p1', product({ status: 'DRAFT', onMarketplace: false, publishProblems }));
    expect(page.text).toContain('Turn on the sale, the workshop, or both');
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('fr', fr);
    translate.use('fr');
    await page.settle();
    expect(page.text).toContain('Activer la vente, l’atelier, ou les deux');
    expect(page.text).toContain('Indiquer le code douanier');
    expect(page.text).toContain('Something new');
  });

  it('hides it with a reason, and shows it again', async () => {
    const page = await show('products', 'p1', ['CATALOG_VIEW', 'CATALOG_MODERATE']);
    await page.answer('GET', '/admin/products/p1', product());
    await page.click('Hide');
    expect(page.text).toContain('The artisan reads this as you write it');
    expect((page.controls('Hide')[1] as HTMLButtonElement).disabled).toBe(true);
    await page.type('reason', ' The photos show another product. ');
    await page.click('Hide', 1);
    const hidden = product({ hiddenAt: '2026-12-21T10:00:00Z', hiddenReason: 'The photos show another product.', onMarketplace: false });
    const sent = await page.answer('POST', '/admin/products/p1/hide', hidden);
    expect(sent.body).toEqual({ reason: 'The photos show another product.' });
    expect(page.text).toContain('Hidden by staff since');
    expect(page.controls('Change the reason')).toHaveLength(1);

    await page.click('Show again');
    await page.answer('POST', '/admin/products/p1/unhide', product());
    expect(page.text).not.toContain('Hidden by staff since');
  });

  it('keeps what was typed when it changed at the same moment, and says when it was deleted', async () => {
    const page = await show('experiences', 'e1', ['CATALOG_VIEW', 'CATALOG_MODERATE']);
    await page.answer('GET', '/admin/experiences/e1', experience());
    await page.click('Hide');
    await page.type('reason', 'Wrong city');
    await page.click('Hide', 1);
    await page.refuse('POST', '/admin/experiences/e1/hide', 409, 'CONFLICT');
    await page.answer('GET', '/admin/experiences/e1', experience());
    expect(page.text).toContain('It changed at the same moment');
    expect(page.field('reason').value).toBe('Wrong city');

    await page.click('Hide', 1);
    await page.refuse('POST', '/admin/experiences/e1/hide', 409, 'CONFLICT');
    await page.answer('GET', '/admin/experiences/e1', experience({ deletedAt: '2026-12-22T10:00:00Z' }));
    expect(page.text).toContain('The guide deleted it on');
    expect(page.controls('Hide')).toHaveLength(0);
  });

  it('says it no longer exists', async () => {
    const page = await show('products', 'gone', ['CATALOG_VIEW']);
    await page.refuse('GET', '/admin/products/gone', 404, 'NOT_FOUND');
    expect(page.text).toContain('It no longer exists.');
  });
});
