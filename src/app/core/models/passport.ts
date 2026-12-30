/** The passports of the objects (`docs/admin/passports.md`). */
export const FACT_KINDS = ['MAKER', 'PLACE', 'MATERIAL', 'TECHNIQUE', 'WORK_TIME'] as const;
export type FactKind = (typeof FACT_KINDS)[number];

interface Link {
  id: string;
  name: string | null;
  onSite: boolean;
}

export interface FactRequest {
  kind: FactKind;
  value: string;
  /** `2027-03-14`: the day the artisan told it, and the day someone of the team saw it. */
  declaredOn: string;
  verifiedOn: string | null;
}

export interface PassportRequest {
  name: string;
  uniquePiece: boolean;
  facts: FactRequest[];
  words: string | null;
  /** The day the artisan agreed that their name is published. */
  nameAgreedOn: string | null;
}

export interface Passport extends PassportRequest {
  id: string;
  /** Printed under the code: it never changes. */
  number: number;
  artisan: Link | null;
  cooperative: Link | null;
  product: Link;
  complete: boolean;
  /** `null` when it is not on the site. */
  publishedAt: string | null;
}
