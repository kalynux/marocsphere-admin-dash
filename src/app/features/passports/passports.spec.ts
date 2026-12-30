import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { Access } from '@core/auth/access';
import { Passport } from '@core/models/passport';
import { PassportsService } from '@core/services/passports.service';
import { PassportPage } from './passport-page';
import { qrLabel } from './qr-label';

@Component({ template: '' })
class Elsewhere {}

const passport = (over: Partial<Passport> = {}): Passport => ({
  id: 'p1', number: 7, name: 'Bol', uniquePiece: true, words: null, nameAgreedOn: '2026-12-01', publishedAt: null, complete: true,
  facts: [{ kind: 'MAKER', value: 'Fatima', declaredOn: '2026-12-01', verifiedOn: '2026-12-02' }],
  artisan: { id: 'a1', name: 'Fatima Z.', onSite: true }, cooperative: null, product: { id: 'x1', name: 'Bol bleu', onSite: true }, ...over,
});

describe('the passport of an object', () => {
  const passports = { one: vi.fn(), create: vi.fn(), update: vi.fn(), publish: vi.fn(), withdraw: vi.fn() };
  let fixture: ComponentFixture<PassportPage>;
  const page = () => fixture.nativeElement as HTMLElement;
  const button = (text: string) => [...page().querySelectorAll('button')].find((b) => b.textContent?.trim() === text);
  const settle = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const open = async (inputs: Record<string, string>) => {
    fixture = TestBed.createComponent(PassportPage);
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    await settle();
  };
  const type = async (selector: string, value: string) => {
    const field = page().querySelector<HTMLInputElement>(selector)!;
    field.value = value;
    field.dispatchEvent(new Event('input'));
    await settle();
  };

  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: Elsewhere }]), provideTranslateService({ lang: 'en' }),
        { provide: Access, useValue: { can: () => true } }, { provide: PassportsService, useValue: passports },
      ],
    });
  });

  it('writes only what the artisan said', async () => {
    passports.create.mockReturnValue(of(passport()));
    await open({ id: 'new', productId: 'x1' });
    await type('#name', 'Bol');
    await type('#value-MAKER', 'Fatima');
    page().querySelector('form')!.dispatchEvent(new Event('submit'));
    await settle();
    expect(passports.create).not.toHaveBeenCalled();
    await type('#declared-MAKER', '2026-12-01');
    page().querySelector('form')!.dispatchEvent(new Event('submit'));
    expect(passports.create).toHaveBeenCalledWith('x1', {
      name: 'Bol', uniquePiece: false, words: null, nameAgreedOn: null,
      facts: [{ kind: 'MAKER', value: 'Fatima', declaredOn: '2026-12-01', verifiedOn: null }],
    });
  });

  it('no longer says verified when the words change', async () => {
    passports.one.mockReturnValue(of(passport()));
    await open({ id: 'p1' });
    expect(page().querySelector<HTMLInputElement>('#verified-MAKER')!.value).toBe('2026-12-02');
    await type('#value-MAKER', 'Khadija');
    expect(page().querySelector<HTMLInputElement>('#verified-MAKER')!.value).toBe('');
  });

  it('publishes a complete one, and shows its label', async () => {
    passports.one.mockReturnValue(of(passport()));
    passports.publish.mockReturnValue(of(passport({ publishedAt: '2026-12-30T08:00:00Z' })));
    await open({ id: 'p1' });
    expect(page().querySelector('img')!.alt).toMatch(/\/passport\/7$/);
    button('PASSPORTS.PUBLISH')!.click();
    await settle();
    expect(button('PASSPORTS.WITHDRAW')).toBeDefined();
  });

  it('draws a code with its quiet border', () => {
    const svg = qrLabel('https://www.marocsphere.com/passport/7', 'MarocSphere 7');
    expect(svg).toContain('M4 4h1v1h-1z');
    expect(svg).toContain('MarocSphere 7');
  });
});
