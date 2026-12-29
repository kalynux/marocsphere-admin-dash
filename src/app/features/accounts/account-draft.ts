import { AccountFields, Address, NewAccountFields } from '@core/models/account';
import { emptyAddress } from '@shared/ui/address-fields';
import { nationalityOf, numberOrNull, splitList, textOrNull } from '@shared/utils/format';
import { AccountKind, AnyProfile, ArtisanProfile, ArtisanProfileRequest, Certification, DmcProfile, GuideProfile, GuideProfileRequest } from '@core/models/admin';

/** The account form's state: plain fields bound with ngModel, turned into a request by {@link accountBody}. */
export interface AccountDraft {
  account: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    phone: string;
    nationality: string;
    preferredLanguage: string;
  };
  artisan: {
    craftCategory: string;
    bio: string;
    city: string;
    /** `''` independent, a cooperative id, or `NEW` with {@link cooperativeName}. */
    cooperative: string;
    cooperativeName: string;
    exportEligible: boolean;
    hasPickup: boolean;
    pickupAddress: Address;
  };
  guide: {
    bio: string;
    city: string;
    languages: string;
    specialties: string;
    yearsOfExperience: number | null;
    licenseNumber: string;
    available: boolean;
    certificationStatus: Certification;
    certificationScore: number | null;
  };
  dmc: { companyName: string; coverageArea: string };
  dmcId: string;
}

export function draftOf(kind: AccountKind, p: AnyProfile | null): AccountDraft {
  const a = p?.account;
  const artisan = kind === 'artisans' ? (p as ArtisanProfile | null) : null;
  const guide = kind === 'guides' ? (p as GuideProfile | null) : null;
  const dmc = kind === 'dmcs' ? (p as DmcProfile | null) : null;
  return {
    account: {
      email: a?.email ?? '',
      password: '',
      firstName: a?.firstName ?? '',
      lastName: a?.lastName ?? '',
      phone: a?.phone ?? '',
      nationality: a?.nationality ?? '',
      preferredLanguage: a?.preferredLanguage ?? 'fr',
    },
    artisan: {
      craftCategory: artisan?.craftCategory ?? '',
      bio: artisan?.bio ?? '',
      city: artisan?.city ?? '',
      cooperative: artisan?.cooperative?.id ?? '',
      cooperativeName: '',
      exportEligible: artisan?.exportEligible ?? false,
      hasPickup: !!artisan?.pickupAddress,
      pickupAddress: artisan?.pickupAddress ? { ...artisan.pickupAddress } : emptyAddress(),
    },
    guide: {
      bio: guide?.bio ?? '',
      city: guide?.city ?? '',
      languages: (guide?.languages ?? []).join(', '),
      specialties: (guide?.specialties ?? []).join(', '),
      yearsOfExperience: guide?.yearsOfExperience ?? null,
      licenseNumber: guide?.licenseNumber ?? '',
      available: guide?.available ?? false,
      certificationStatus: guide?.certificationStatus ?? 'PENDING',
      certificationScore: guide?.certificationScore ?? null,
    },
    dmc: { companyName: dmc?.companyName ?? '', coverageArea: dmc?.coverageArea ?? '' },
    dmcId: artisan?.dmcId ?? guide?.dmcId ?? '',
  };
}

/**
 * The request for `POST` (creating) or `PUT` (changing) `/api/admin/<kind>`. A `PUT` replaces the
 * whole profile, so every field is sent. The email and a first password go only with a new
 * account (a DMC has no password: it cannot sign in).
 */
export function accountBody(kind: AccountKind, d: AccountDraft, creating: boolean): Record<string, unknown> {
  const fields: AccountFields = {
    firstName: d.account.firstName.trim(),
    lastName: d.account.lastName.trim(),
    phone: textOrNull(d.account.phone),
    nationality: nationalityOf(d.account.nationality),
    preferredLanguage: textOrNull(d.account.preferredLanguage),
  };
  const email = d.account.email.trim();
  const identity: AccountFields | NewAccountFields = !creating
    ? fields
    : kind === 'dmcs'
      ? { ...fields, email }
      : { ...fields, email, password: d.account.password };
  switch (kind) {
    case 'clients':
      return { account: identity };
    case 'artisans': {
      const a = d.artisan;
      const isNew = a.cooperative === 'NEW';
      return {
        account: identity,
        profile: {
          craftCategory: a.craftCategory.trim(),
          bio: textOrNull(a.bio),
          city: textOrNull(a.city),
          cooperativeId: isNew || !a.cooperative ? null : a.cooperative,
          cooperativeName: isNew ? textOrNull(a.cooperativeName) : null,
          exportEligible: a.exportEligible,
          pickupAddress: a.hasPickup ? a.pickupAddress : null,
        } satisfies ArtisanProfileRequest,
        dmcId: d.dmcId || null,
      };
    }
    case 'guides': {
      const g = d.guide;
      return {
        account: identity,
        profile: {
          bio: textOrNull(g.bio),
          city: textOrNull(g.city),
          languages: splitList(g.languages).map((l) => l.toLowerCase()),
          specialties: splitList(g.specialties),
          yearsOfExperience: numberOrNull(g.yearsOfExperience),
          licenseNumber: textOrNull(g.licenseNumber),
          available: g.available,
        } satisfies GuideProfileRequest,
        certificationStatus: g.certificationStatus,
        certificationScore: numberOrNull(g.certificationScore),
        dmcId: d.dmcId || null,
      };
    }
    case 'dmcs':
      return { account: identity, profile: { companyName: d.dmc.companyName.trim(), coverageArea: textOrNull(d.dmc.coverageArea) } };
  }
}
