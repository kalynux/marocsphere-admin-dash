/** A travellers' group, as staff see it (`docs/admin/travel-groups.md`). */
export interface TripPerson {
  userId: string;
  clientId: string | null;
  name: string | null;
  email: string | null;
  enabled: boolean;
}

export interface TripGroup {
  id: string;
  title: string;
  description: string | null;
  city: string;
  startDate: string;
  endDate: string;
  places: number;
  memberCount: number;
  languages: string[];
  status: 'OPEN' | 'CLOSED';
  onSite: boolean;
  organiser: TripPerson;
  /** Requests nobody answered yet. */
  requests: number;
  hiddenAt: string | null;
  hiddenReason: string | null;
  hiddenBy: string | null;
  createdAt: string;
}

export interface TripMember {
  id: string;
  person: TripPerson;
  organiser: boolean;
  status: 'REQUESTED' | 'INVITED' | 'MEMBER' | 'DECLINED' | 'LEFT' | 'REMOVED';
  since: string;
}

export interface TripSummary {
  open: number;
  travellers: number;
  waiting: number;
  alone: number;
  hidden: number;
}
