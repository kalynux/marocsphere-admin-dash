/** A departure on a fixed date (`docs/admin/departures.md`). */
export interface Departure {
  id: string;
  host: { type: 'GUIDE' | 'COOPERATIVE'; id: string; name: string | null; city: string | null; onSite: boolean };
  /** Who receives the travellers of a cooperative. */
  artisan: { id: string; name: string } | null;
  status: 'PROPOSED' | 'OPEN' | 'CONFIRMED' | 'CANCELLED';
  title: string;
  description: string;
  city: string;
  meetingPoint: string;
  /** Calendar days, and `09:00` in Morocco. */
  startDate: string;
  startTime: string;
  endDate: string;
  decideBy: string;
  minPeople: number;
  maxPeople: number;
  peopleCount: number;
  pricePerPerson: number;
  included: string[];
  programme: DepartureStep[];
  languages: string[];
  past: boolean;
  /** Off the site while staff check something. */
  paused: boolean;
  cancelCause: 'MINIMUM_NOT_REACHED' | 'NOT_APPROVED' | 'HOST' | 'STAFF' | 'HOST_LEFT' | null;
  cancelReason: string | null;
}

interface DepartureStep {
  day: number;
  title: string;
  details: string | null;
}

export type DepartureRequest = Pick<
  Departure,
  'title' | 'description' | 'city' | 'meetingPoint' | 'startDate' | 'startTime' | 'endDate' | 'decideBy' | 'included' | 'programme' | 'languages'
> & { minPeople: number | null; maxPeople: number | null; pricePerPerson: number | null };

interface DepartureSeat {
  id: string;
  name: string | null;
  people: number;
  note: string | null;
  /** `WAITING`: not in it, there was no room. */
  status: 'JOINED' | 'WAITING' | 'LEFT' | 'REMOVED';
  since: string;
  /** When they said, in the last three days, that they still come. */
  comingAt: string | null;
}

/** `onSite`: visitors can find it. */
export interface StaffDeparture {
  departure: Departure;
  onSite: boolean;
}

export interface StaffSeat {
  seat: DepartureSeat;
  userId: string;
  email: string | null;
}

export interface DepartureSummary {
  proposed: number;
  open: number;
  confirmed: number;
  travellers: number;
  deciding: number;
  cancelled: number;
}
