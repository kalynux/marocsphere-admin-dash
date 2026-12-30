import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import { ApiError } from '@core/api/api-error';
import { Access } from '@core/auth/access';
import { Departure, StaffDeparture } from '@core/models/departure';
import { ContentService } from '@core/services/content.service';
import { DeparturesService } from '@core/services/departures.service';
import { DeparturePage } from './departure-page';
import { NewDeparturePage } from './new-departure-page';

@Component({ template: '' })
class Elsewhere {}

const staff = (over: Partial<Departure> = {}): StaffDeparture => ({
  onSite: over.status !== 'PROPOSED',
  departure: {
    id: 'd1', host: { type: 'GUIDE', id: 'g1', name: 'Youssef', city: null, onSite: true }, artisan: null, status: 'OPEN', title: 'Vallée', description: 'Marche', city: 'Marrakech', meetingPoint: 'Place', startDate: '2999-03-14',
    startTime: '09:00', endDate: '2999-03-14', decideBy: '2999-03-10', minPeople: 4, maxPeople: 6, peopleCount: 2, pricePerPerson: 45_000, included: ['Guide'], programme: [{ day: 1, title: 'Marche', details: null }],
    languages: ['fr'], past: false, paused: false, cancelCause: null, cancelReason: null, ...over,
  },
});
const SEAT = { seat: { id: 's1', name: 'Emma', people: 2, note: null, status: 'JOINED', since: '2026-12-30T04:00:00Z' }, userId: 'u1', email: 'e@example.test' };

describe('the departures of the staff', () => {
  const departures = { one: vi.fn(), seats: vi.fn(), approve: vi.fn(), confirm: vi.fn(), cancel: vi.fn(), remove: vi.fn(), create: vi.fn(), artisans: vi.fn() };
  const cooperatives = vi.fn();
  let held: string[];
  let fixture: ComponentFixture<unknown>;
  const page = () => fixture.nativeElement as HTMLElement;
  const button = (text: string) => [...page().querySelectorAll('button')].find((b) => b.textContent?.trim() === text);
  const settle = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const open = async (d: StaffDeparture) => {
    departures.one.mockReturnValue(of(d));
    fixture = TestBed.createComponent(DeparturePage);
    fixture.componentRef.setInput('id', 'd1');
    await settle();
  };
  const type = async (selector: string, value: string) => {
    const field = page().querySelector<HTMLInputElement | HTMLSelectElement>(selector)!;
    field.value = value;
    field.dispatchEvent(new Event('input'));
    field.dispatchEvent(new Event('change'));
    await settle();
  };

  beforeEach(() => {
    vi.resetAllMocks();
    held = ['COMMUNITY_VIEW', 'COMMUNITY_MODERATE', 'COOPERATIVES_EDIT'];
    departures.seats.mockReturnValue(of([SEAT]));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: Elsewhere }]), provideTranslateService({ lang: 'en' }),
        { provide: Access, useValue: { can: (p: string) => held.includes(p), canAny: () => false } },
        { provide: DeparturesService, useValue: departures },
        { provide: ContentService, useValue: { cooperatives } },
      ],
    });
  });

  it('puts the first one of a guide online, and never writes it', async () => {
    departures.approve.mockReturnValue(of(staff()));
    await open(staff({ status: 'PROPOSED' }));
    expect(page().textContent).toContain('DEPARTURES.FIRST');
    button('DEPARTURES.APPROVE')!.click();
    await settle();
    expect(departures.approve).toHaveBeenCalledWith('d1');
    expect(button('DEPARTURES.APPROVE')).toBeUndefined();
    expect(button('DEPARTURES.EDIT')).toBeUndefined();
    expect(button('DEPARTURES.CONFIRM')).toBeUndefined();
  });

  it('changes nothing for who may only look', async () => {
    held = ['COMMUNITY_VIEW'];
    await open(staff({ status: 'PROPOSED' }));
    expect(page().querySelectorAll('button')).toHaveLength(0);
  });

  it('cancels with a reason, and keeps it when it is refused', async () => {
    departures.cancel.mockReturnValue(throwError(() => new ApiError('DEPARTURE_CLOSED', '', 409)));
    await open(staff());
    button('DEPARTURES.CANCEL')!.click();
    await settle();
    await type('#reason', 'Annoncé deux fois');
    page().querySelector<HTMLButtonElement>('[role=dialog] .btn-danger')!.click();
    await settle();
    expect(departures.cancel).toHaveBeenCalledWith('d1', 'Annoncé deux fois');
    expect(page().querySelector<HTMLTextAreaElement>('#reason')!.value).toBe('Annoncé deux fois');
    expect(page().textContent).toContain('DEPARTURES.ERROR_CLOSED');
  });

  it('opens one only for a published cooperative, with the artisan who receives', async () => {
    cooperatives.mockReturnValue(of({ items: [{ id: 'c1', name: 'Safi', publishedAt: '2026-12-30T04:00:00Z' }, { id: 'c2', name: 'Not yet', publishedAt: null }], meta: null }));
    departures.artisans.mockReturnValue(of([{ id: 'a1', name: 'Fatima' }]));
    departures.create.mockReturnValue(of(staff()));
    fixture = TestBed.createComponent(NewDeparturePage);
    await settle();
    expect(page().querySelectorAll('#cooperative option')).toHaveLength(2);
    await type('#title', 'Poterie');
    await type('#price', '200');
    await type('#cooperative', 'c1');
    expect(departures.artisans).toHaveBeenCalledWith('c1');
    expect(button('DEPARTURES.OPEN_IT')!.disabled).toBe(true);
    await type('#artisan', 'a1');
    page().querySelector('form')!.dispatchEvent(new Event('submit'));
    await settle();
    expect(departures.create).toHaveBeenCalledWith('c1', 'a1', expect.objectContaining({ title: 'Poterie', pricePerPerson: 20_000 }));
  });

  it('says what is missing when no cooperative is on the site', async () => {
    cooperatives.mockReturnValue(of({ items: [{ id: 'c2', name: 'Not yet', publishedAt: null }], meta: null }));
    departures.artisans.mockReturnValue(of([]));
    fixture = TestBed.createComponent(NewDeparturePage);
    await settle();
    expect(page().textContent).toContain('DEPARTURES.NO_COOPERATIVE');
    expect(page().textContent).not.toContain('DEPARTURES.NO_ARTISAN');
  });
});
