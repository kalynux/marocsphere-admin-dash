import { Component, Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { Access } from '@core/auth/access';
import { Deal, Partner } from '@core/models/network';
import { NetworkService } from '@core/services/network.service';
import { TodoService } from '@core/services/todo.service';
import { DepartureDeal } from './departure-deal';
import { PartnerPage } from './partner-page';
import { PartnersPage } from './partners-page';
import { ResultsPage } from './results-page';

const partner = (over: Partial<Partner> = {}): Partner => ({
  id: 'p1', kind: 'HOST', code: 'HOTE-MARRAKECH-001', name: 'Riad Test', city: 'Marrakech', contact: null, licenceNumber: null, licenceVerifiedOn: null, trainedOn: null, cooperativeId: null,
  hasLink: false, linkMadeAt: null, suspendedAt: null, suspendedReason: null, ...over,
});
const balance = { people: 4, income: 150_000, paidOut: 160_000, left: -10_000 };
const deal = (over: Partial<Deal> = {}): Deal => ({ agency: null, animator: null, accepted: false, shares: [], atMinimum: balance, atMaximum: balance, commissionsAllowed: false, seats: [], receipts: [], ...over });
const page = <T>(...items: T[]) => of({ items, meta: { total: items.length, page: 1, limit: 20, pages: 1 } });

@Component({ template: '' })
class Elsewhere {}

describe('the partners of the staff', () => {
  const network = {
    partners: vi.fn(), partner: vi.fn(), create: vi.fn(), update: vi.fn(), newKey: vi.fn(), suspend: vi.fn(), resume: vi.fn(),
    deal: vi.fn(), writeDeal: vi.fn(), reports: vi.fn(), closeReport: vi.fn(), results: vi.fn(), applications: vi.fn(), accept: vi.fn(), decline: vi.fn(),
  };
  let held: string[];
  let fixture: ComponentFixture<unknown>;
  const root = () => fixture.nativeElement as HTMLElement;
  const settle = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const open = async (component: Type<unknown>, inputs: Record<string, unknown> = {}) => {
    fixture = TestBed.createComponent(component);
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    await settle();
  };
  const button = (text: string) => [...root().querySelectorAll('button')].filter((b) => b.textContent?.trim() === text).at(-1);
  const type = async (selector: string, value: string) => {
    const field = root().querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(selector)!;
    field.value = value;
    field.dispatchEvent(new Event('input'));
    field.dispatchEvent(new Event('change'));
    await settle();
  };

  beforeEach(() => {
    vi.resetAllMocks();
    held = ['COOPERATIVES_VIEW', 'COOPERATIVES_EDIT'];
    network.partners.mockReturnValue(page(partner()));
    network.partner.mockReturnValue(of(partner()));
    network.reports.mockReturnValue(page());
    network.applications.mockReturnValue(page());
    network.deal.mockReturnValue(of(deal()));
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: '**', component: Elsewhere }]), provideTranslateService({ lang: 'en' }), { provide: NetworkService, useValue: network }, { provide: TodoService, useValue: { refresh: vi.fn() } }, { provide: Access, useValue: { can: (p: string) => held.includes(p) } }],
    });
  });

  it('writes a new agency with its licence', async () => {
    network.create.mockReturnValue(of(partner()));
    await open(PartnerPage);
    await type('#kind', 'AGENCY');
    await type('#name', 'Agence A');
    await type('#city', 'Marrakech');
    await type('#licence', '12/2020');
    await type('#seen', '2026-12-30');
    button('COMMON.SAVE')!.click();
    expect(network.create).toHaveBeenCalledWith('AGENCY', { name: 'Agence A', city: 'Marrakech', contact: null, licenceNumber: '12/2020', licenceVerifiedOn: '2026-12-30', trainedOn: null }, null);
  });

  it('makes a partner of who asked, and opens their page', async () => {
    network.applications.mockReturnValue(page({ id: 'a1', kind: 'AGENCY', name: 'Atlas', city: 'Agadir', contact: 'a@atlas.test', licenceNumber: '7/2019', message: null, createdAt: '2026-12-30T04:00:00Z' }));
    network.accept.mockReturnValue(of(partner({ id: 'p9' })));
    await open(PartnersPage);
    expect(root().textContent).toContain('a@atlas.test');
    button('NETWORK.ACCEPT_THEM')!.click();
    await settle();
    button('NETWORK.ACCEPT_THEM')!.click();
    await settle();
    expect(network.accept).toHaveBeenCalledWith('a1', null);
    expect(TestBed.inject(Router).url).toBe('/partners/p9');
  });

  it('shows a private link once, with its secret after the #', async () => {
    network.newKey.mockReturnValue(of({ key: 'secret' }));
    await open(PartnerPage, { id: 'p1' });
    expect(root().querySelector<HTMLInputElement>('#name')!.value).toBe('Riad Test');
    button('NETWORK.FIRST_LINK')!.click();
    await settle();
    expect(root().textContent).toContain('/partner-space#key=secret');
    button('NETWORK.MAKE_LINK')!.click();
    await settle();
    expect(root().textContent).toContain('NETWORK.NEW_LINK_TEXT');
    expect(network.newKey).toHaveBeenCalledTimes(1);
  });

  it('keeps commissions closed and warns when the price is too low', async () => {
    network.partners.mockReturnValue(page(partner({ id: 'a1', kind: 'AGENCY', name: 'Seen', licenceVerifiedOn: '2026-12-30' }), partner({ id: 'a2', kind: 'AGENCY', name: 'Unseen' })));
    network.writeDeal.mockReturnValue(of(deal()));
    await open(DepartureDeal, { id: 'd1' });
    expect(root().querySelector<HTMLInputElement>('input[aria-label="SHARE_ROLE.PROPOSER (MAD)"]')!.disabled).toBe(true);
    expect(root().querySelector('.text-red-700')).not.toBeNull();
    expect([...root().querySelectorAll('#agency option')].map((o) => o.textContent)).toEqual(['—', 'Seen']);
    await type('#agency', 'a1');
    await type('input[aria-label="SHARE_ROLE.GUIDE (MAD)"]', '400');
    button('COMMON.SAVE')!.click();
    expect(network.writeDeal).toHaveBeenCalledWith('d1', { agencyId: 'a1', animatorId: null, shares: [{ role: 'GUIDE', amount: 40_000, per: 'GROUP', shown: false }] });
  });

  it('puts the problems reported first and closes one with words', async () => {
    network.reports.mockReturnValue(page({ id: 'r1', partnerId: 'p1', partnerName: 'Riad Test', partnerKind: 'HOST', departureId: 'd1', departureTitle: 'Vallée', departureDate: '2027-03-20', departurePaused: false, text: 'Autre boutique', createdAt: '2026-12-30T04:00:00Z', closedAt: null, answer: null }));
    network.closeReport.mockReturnValue(of({}));
    await open(PartnersPage);
    expect(root().textContent).toContain('Autre boutique');
    button('NETWORK.CLOSE_REPORT')!.click();
    await settle();
    await type('#reason', 'Vu');
    button('NETWORK.CLOSE_REPORT')!.click();
    expect(network.closeReport).toHaveBeenCalledWith('r1', 'Vu');
  });

  it('says nothing of the reviews when there is none', async () => {
    network.results.mockReturnValue(of({ departures: 2, guaranteed: 1, cancelled: 1, people: 4, present: 3, sharesToPay: 2, sharesPaid: 1, receipts: 1, received: 75_000, reviews: 0, averageRating: null, priceDifferences: 0, openReports: 0, passports: 1, partners: [] }));
    await open(ResultsPage);
    expect(root().textContent).toContain('1 / 2');
    expect(root().textContent).toContain('—');
  });
});
