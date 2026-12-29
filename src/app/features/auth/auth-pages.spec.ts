import { TestBed } from '@angular/core/testing';
import { Session } from '@core/auth/session';
import { open } from '../../testing/page';
import { ChangeEmailPage } from './change-email-page';
import { ForgotPasswordPage } from './forgot-password-page';
import { LoginPage } from './login-page';
import { ResetPasswordPage } from './reset-password-page';

const ME = { id: 'u-me', email: 'old@example.com', role: 'ADMIN', firstName: 'Me', lastName: 'Myself' };

describe('sign-in', () => {
  it('says how long to wait after too many tries, and blocks the button meanwhile', async () => {
    const page = await open(LoginPage, { path: 'login', permissions: null });
    await page.type('email', 'me@example.com');
    await page.type('password', 'wrong');
    await page.click('Sign in');
    await page.refuse('POST', '/auth/login', 429, 'RATE_LIMITED', { retryAfterSeconds: 230 });
    expect(page.text).toContain('Try again in 4 minutes');
    expect(page.controls('Sign in')[0].hasAttribute('disabled')).toBe(true);
    // The wait is for that email: another one may be tried.
    await page.type('email', 'other@example.com');
    expect(page.controls('Sign in')[0].hasAttribute('disabled')).toBe(false);
  });
});

describe('forgotten password', () => {
  it('gives the same answer whether or not an account exists', async () => {
    const page = await open(ForgotPasswordPage, { path: 'forgot-password', permissions: null });
    await page.type('email', ' me@example.com ');
    await page.click('Send the link');
    const request = await page.answer('POST', '/auth/password-reset', null);
    expect(request.body).toEqual({ email: 'me@example.com' });
    expect(page.text).toContain('If an account has this email');
  });
});

describe('/reset-password', () => {
  const at = '/reset-password#token=abc-123_X';

  it('asks for 12 characters, sends the token of the link, then signs this browser out', async () => {
    const page = await open(ResetPasswordPage, { path: 'reset-password', at });
    await page.type('next', 'elevenchars');
    await page.type('again', 'elevenchars');
    expect(page.controls('Change the password')[0].hasAttribute('disabled')).toBe(true);
    await page.type('next', 'a new long password');
    await page.type('again', 'a new long password');
    await page.click('Change the password');
    const request = await page.answer('POST', '/auth/password-reset/confirm', null);
    expect(request.body).toEqual({ token: 'abc-123_X', newPassword: 'a new long password' });
    await page.answer('POST', '/auth/logout', null);
    expect(page.text).toContain('Your password was changed');
    expect(TestBed.inject(Session).status()).toBe('signed-out');
  });

  it('takes the token out of the address', async () => {
    window.history.replaceState(null, '', '/reset-password#token=abc');
    await open(ResetPasswordPage, { path: 'reset-password', at });
    expect(window.location.hash).toBe('');
  });

  it('offers a new link when this one no longer works, or when there is none', async () => {
    const page = await open(ResetPasswordPage, { path: 'reset-password', at });
    await page.type('next', 'a new long password');
    await page.type('again', 'a new long password');
    await page.click('Change the password');
    await page.refuse('POST', '/auth/password-reset/confirm', 400, 'AUTH_RESET_LINK_INVALID');
    expect(page.controls('Ask for a new link')).toHaveLength(1);
  });

  it('says the link is not valid without a token', async () => {
    const page = await open(ResetPasswordPage, { path: 'reset-password' });
    expect(page.text).toContain('no longer valid');
  });
});

describe('/change-email', () => {
  const at = '/change-email#token=tok';

  it('changes the address on a click only', async () => {
    const page = await open(ChangeEmailPage, { path: 'change-email', at });
    page.notAsked('POST', '/account/email/confirm');
    await page.click('Confirm my new address');
    const request = await page.answer('POST', '/account/email/confirm', { ...ME, email: 'new@example.com' });
    expect(request.body).toEqual({ token: 'tok' });
    expect(page.text).toContain('Your address is now new@example.com');
  });

  it('signs in first, and keeps the token', async () => {
    const page = await open(ChangeEmailPage, { path: 'change-email', at, permissions: null });
    await page.refuse('GET', '/account/me', 401, 'AUTH_MISSING_TOKEN');
    expect(page.text).toContain('the old one');
    await page.type('email', 'old@example.com');
    await page.type('password', 'secret');
    await page.click('Sign in');
    await page.answer('POST', '/auth/login', { user: ME, expiresAt: '2027-01-01T00:00:00Z' });
    await page.click('Confirm my new address');
    expect((await page.answer('POST', '/account/email/confirm', ME)).body).toEqual({ token: 'tok' });
  });

  it('shows the success when the link had already done its work', async () => {
    const page = await open(ChangeEmailPage, { path: 'change-email', at });
    await page.click('Confirm my new address');
    await page.refuse('POST', '/account/email/confirm', 400, 'AUTH_EMAIL_LINK_INVALID');
    await page.answer('GET', '/account/me', { ...ME, email: 'new@example.com' });
    expect(page.text).toContain('Your address is now new@example.com');
  });

  it('says the link is no longer valid when the address is the same', async () => {
    const page = await open(ChangeEmailPage, { path: 'change-email', at });
    await page.click('Confirm my new address');
    await page.refuse('POST', '/account/email/confirm', 400, 'AUTH_EMAIL_LINK_INVALID');
    await page.answer('GET', '/account/me', { ...ME, email: 'me@example.com' });
    expect(page.text).toContain('no longer valid');
  });
});
