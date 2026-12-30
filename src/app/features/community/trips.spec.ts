import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import { ApiError } from '@core/api/api-error';
import { Access } from '@core/auth/access';
import { TripGroup, TripMember, TripPerson } from '@core/models/trip-group';
import { TripGroupsService } from '@core/services/trip-groups.service';
import { TripPage } from './trip-page';
import { TripsPage } from './trips-page';

const person = (name: string): TripPerson => ({ userId: name, clientId: `c-${name}`, name, email: null, enabled: true });
const TRIP: TripGroup = {
  id: 't1', title: 'Fès', description: null, city: 'Fès', startDate: '2027-03-14', endDate: '2027-03-16', places: 4, memberCount: 2, languages: [], status: 'OPEN',
  onSite: true, organiser: person('Amina'), requests: 1, hiddenAt: null, hiddenReason: null, hiddenBy: null, createdAt: '2026-12-30T04:00:00Z',
};
const MEMBERS: TripMember[] = [
  { id: 'm1', person: person('Amina'), organiser: true, status: 'MEMBER', since: '2026-12-30T04:00:00Z' },
  { id: 'm2', person: person('Sofia'), organiser: false, status: 'MEMBER', since: '2026-12-30T04:00:00Z' },
  { id: 'm3', person: person('Leo'), organiser: false, status: 'LEFT', since: '2026-12-30T04:00:00Z' },
];

describe('the travel groups of the staff', () => {
  const trips = { list: vi.fn(), summary: vi.fn(), one: vi.fn(), members: vi.fn(), hide: vi.fn(), unhide: vi.fn(), invite: vi.fn(), remove: vi.fn() };
  let held: string[];
  let fixture: ComponentFixture<unknown>;
  const page = () => fixture.nativeElement as HTMLElement;
  const button = (text: string) => [...page().querySelectorAll('button')].filter((b) => b.textContent?.includes(text));
  const settle = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const open = async () => {
    fixture = TestBed.createComponent(TripPage);
    fixture.componentRef.setInput('id', 't1');
    await settle();
  };

  beforeEach(() => {
    vi.resetAllMocks();
    held = ['COMMUNITY_VIEW', 'COMMUNITY_MODERATE'];
    trips.one.mockReturnValue(of(TRIP));
    trips.members.mockReturnValue(of(MEMBERS));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]), provideTranslateService({ lang: 'en' }),
        { provide: Access, useValue: { can: (p: string) => held.includes(p), canAny: () => false } },
        { provide: TripGroupsService, useValue: trips },
      ],
    });
  });

  it('shows how the groups do, and each with its page', async () => {
    trips.summary.mockReturnValue(of({ open: 3, travellers: 7, waiting: 2, alone: 1, hidden: 0 }));
    trips.list.mockReturnValue(of({ items: [TRIP], meta: { total: 1, page: 1, limit: 20, pages: 1 } }));
    fixture = TestBed.createComponent(TripsPage);
    fixture.componentRef.setInput('waiting', 'true');
    await settle();
    expect(trips.list.mock.lastCall?.[0]).toMatchObject({ waiting: 'true' });
    expect(page().querySelectorAll('dd')[1].textContent).toBe('7');
    expect(page().querySelector('td a')?.getAttribute('href')).toBe('/trips/t1');
  });

  it('takes out a member, never the organiser nor who left', async () => {
    trips.remove.mockReturnValue(of(MEMBERS.slice(0, 1)));
    await open();
    expect(button('TRIP.REMOVE')).toHaveLength(1);
    button('TRIP.REMOVE')[0].click();
    await settle();
    expect(trips.remove).not.toHaveBeenCalled();
    page().querySelector<HTMLButtonElement>('[role=dialog] .btn-danger')!.click();
    await settle();
    expect(trips.remove).toHaveBeenCalledWith('t1', 'm2');
  });

  it('keeps the email typed when nobody has it', async () => {
    trips.invite.mockReturnValue(throwError(() => new ApiError('NOT_FOUND', '', 404)));
    await open();
    const field = page().querySelector<HTMLInputElement>('#email')!;
    field.value = 'someone@example.test';
    field.dispatchEvent(new Event('input'));
    await settle();
    button('TRIP.SEND_INVITATION')[0].click();
    await settle();
    expect(trips.invite).toHaveBeenCalledWith('t1', 'someone@example.test');
    expect(page().querySelector('[role=alert]')?.textContent).toContain('TRIP.NO_CLIENT');
    expect(field.value).toBe('someone@example.test');
  });

  it('changes nothing for who may only look', async () => {
    held = ['COMMUNITY_VIEW'];
    await open();
    expect(page().querySelectorAll('button')).toHaveLength(0);
  });
});
