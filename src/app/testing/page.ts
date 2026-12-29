import { HttpRequest, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { credentialsInterceptor } from '@core/api/credentials.interceptor';
import { Access } from '@core/auth/access';
import { Session } from '@core/auth/session';
import { Account, StaffRole } from '@core/models/account';
import en from '../../../public/assets/i18n/en.json';

const API = 'http://localhost:8080/api';

// The test browser draws nothing: a chart keeps its first width.
globalThis.ResizeObserver ??= class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};

function staffAccount(role: StaffRole): Account {
  return {
    id: 'u-me',
    email: 'me@example.com',
    emailVerifiedAt: '2026-12-01T00:00:00Z',
    role,
    firstName: 'Me',
    lastName: 'Myself',
    phone: null,
    nationality: null,
    preferredLanguage: 'fr',
    profileId: null,
    createdAt: '2026-12-01T00:00:00Z',
  };
}

export interface Opening {
  /** The route's path (`accounts/:kind`); any other address shows nothing. */
  path: string;
  /** The address opened, `path` when absent. */
  at?: string;
  /** What the member holds; signed out when `null`. */
  permissions?: string[] | null;
  role?: StaffRole;
}

/**
 * A page opened by the router, with the English texts, for a member who holds `permissions`. The
 * test plays the API: {@link Opened.answer} and {@link Opened.refuse}. For specs only.
 */
export async function open(page: Type<unknown>, opening: Opening): Promise<Opened> {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([{ path: opening.path, component: page }, { path: '**', children: [] }], withComponentInputBinding()),
      provideHttpClient(withInterceptors([credentialsInterceptor])),
      provideHttpClientTesting(),
      provideTranslateService({ fallbackLang: 'en' }),
    ],
  });
  const translate = TestBed.inject(TranslateService);
  translate.setTranslation('en', en);
  translate.use('en');
  if (opening.permissions !== null) {
    const role = opening.role ?? 'ADMIN';
    TestBed.inject(Session).updated(staffAccount(role));
    TestBed.inject(Access).mine.set({ role, level: 2, staff: true, permissions: opening.permissions ?? [] });
  }
  const opened = new Opened(await RouterTestingHarness.create(opening.at ?? '/' + opening.path));
  await opened.settle();
  return opened;
}

export class Opened {
  private readonly http = TestBed.inject(HttpTestingController);

  constructor(private readonly harness: RouterTestingHarness) {}

  get element(): HTMLElement {
    return this.harness.fixture.nativeElement as HTMLElement;
  }

  /** What the page says, on one line. */
  get text(): string {
    return (this.element.textContent ?? '').replace(/\s+/g, ' ').trim();
  }

  /** Lets the page react (promises, signals, effects, form fields). Not `whenStable`: it waits for the calls the test has yet to answer. */
  async settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      this.harness.fixture.detectChanges();
      await new Promise((done) => setTimeout(done));
    }
    this.harness.fixture.detectChanges();
  }

  /** Answers the request waiting on this path (after `/api`), and gives it back. */
  async answer(method: string, path: string, data: unknown, total?: number): Promise<HttpRequest<unknown>> {
    const call = this.waiting(method, path);
    call.flush({ success: true, data, ...(total === undefined ? {} : { meta: { total, page: 1, limit: 20, pages: Math.ceil(total / 20) } }) });
    await this.settle();
    return call.request;
  }

  async refuse(method: string, path: string, status: number, code: string, details?: Record<string, unknown>): Promise<HttpRequest<unknown>> {
    const call = this.waiting(method, path);
    call.flush({ success: false, requestId: 'r-1', error: { code, message: code, statusCode: status, details } }, { status, statusText: code });
    await this.settle();
    return call.request;
  }

  /** Nothing was asked on this path. */
  notAsked(method: string, path: string): void {
    this.http.expectNone((r) => r.method === method && r.url === API + path);
  }

  /** The buttons and links showing exactly this text. */
  controls(label: string): HTMLElement[] {
    return [...this.element.querySelectorAll<HTMLElement>('button, a')].filter((e) => e.textContent?.replace(/\s+/g, ' ').trim() === label);
  }

  async click(label: string, index = 0): Promise<void> {
    const control = this.controls(label)[index];
    if (!control) throw new Error(`No button or link "${label}" in: ${this.text}`);
    control.click();
    await this.settle();
  }

  field<T extends HTMLElement = HTMLInputElement>(id: string): T {
    const field = this.element.querySelector<T>('#' + id);
    if (!field) throw new Error(`No field #${id}`);
    return field;
  }

  async type(id: string, value: string): Promise<void> {
    const field = this.field(id);
    field.value = value;
    field.dispatchEvent(new Event(field.tagName === 'SELECT' ? 'change' : 'input'));
    await this.settle();
  }

  private waiting(method: string, path: string) {
    return this.http.expectOne((r) => r.method === method && r.url === API + path);
  }
}
