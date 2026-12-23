import { GuideProfile } from '@core/models/admin';
import { accountBody, draftOf } from './account-draft';

describe('accountBody', () => {
  it('sends the email and a password only when creating, and no password for a DMC', () => {
    const d = draftOf('clients', null);
    Object.assign(d.account, { email: ' sara@example.com ', password: 'a first password', firstName: 'Sara', lastName: 'B' });
    expect(accountBody('clients', d, true)['account']).toMatchObject({ email: 'sara@example.com', password: 'a first password' });
    expect(accountBody('clients', d, false)['account']).not.toHaveProperty('email');
    expect(accountBody('dmcs', d, true)['account']).not.toHaveProperty('password');
  });

  it('turns an artisan cooperative choice into an id or a new name', () => {
    const d = draftOf('artisans', null);
    d.artisan.cooperative = 'NEW';
    d.artisan.cooperativeName = 'Coopérative Atlas';
    expect(accountBody('artisans', d, false)['profile']).toMatchObject({ cooperativeId: null, cooperativeName: 'Coopérative Atlas' });
    d.artisan.cooperative = '65a';
    expect(accountBody('artisans', d, false)['profile']).toMatchObject({ cooperativeId: '65a', cooperativeName: null });
    d.artisan.cooperative = '';
    expect(accountBody('artisans', d, false)['profile']).toMatchObject({ cooperativeId: null, cooperativeName: null, pickupAddress: null });
  });

  it('keeps a guide certification as it was', () => {
    const guide = {
      id: 'g',
      account: { userId: 'u', email: 'g@x', firstName: 'Y', lastName: 'Z', phone: null, nationality: null, preferredLanguage: 'fr', status: 'ENABLED' },
      bio: null,
      city: 'Fès',
      languages: ['fr', 'ar'],
      specialties: [],
      yearsOfExperience: 4,
      licenseNumber: 'L-1',
      certificationStatus: 'CERTIFIED',
      certificationScore: 4.5,
      available: true,
      dmcId: null,
    } as unknown as GuideProfile;
    const body = accountBody('guides', draftOf('guides', guide), false);
    expect(body).toMatchObject({ certificationStatus: 'CERTIFIED', certificationScore: 4.5, dmcId: null });
    expect(body['profile']).toMatchObject({ languages: ['fr', 'ar'], yearsOfExperience: 4, licenseNumber: 'L-1', available: true });
  });
});
