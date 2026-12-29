import { TestBed } from '@angular/core/testing';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import fr from '../../../../public/assets/i18n/fr.json';
import { History } from './history';

describe('the history of a booking or an order', () => {
  it('translates a reason the API wrote, and keeps one a person wrote', () => {
    TestBed.configureTestingModule({ imports: [History], providers: [provideTranslateService()] });
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('fr', fr);
    translate.use('fr');
    const history = TestBed.createComponent(History);
    history.componentRef.setInput('prefix', 'BOOKING_STATUS.');
    history.componentRef.setInput('items', [
      { from: 'PENDING_PAYMENT', to: 'CONFIRMED', at: '2026-12-20T10:00:00Z', byUserId: null, byRole: 'SYSTEM', reason: null },
      { from: 'CONFIRMED', to: 'EXPIRED', at: '2026-12-21T10:00:00Z', byUserId: null, byRole: 'SYSTEM', reason: 'Not paid in time' },
      { from: 'CONFIRMED', to: 'CANCELLED', at: '2026-12-22T10:00:00Z', byUserId: 'u1', byRole: 'CLIENT', reason: 'My flight was moved' },
    ]);
    history.detectChanges();
    const text = history.nativeElement.textContent as string;
    expect(text).toContain('“Pas payé à temps”');
    expect(text).toContain('“My flight was moved”');
  });
});
