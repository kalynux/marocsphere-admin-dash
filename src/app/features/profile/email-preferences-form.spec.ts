import { open } from '../../testing/page';
import { EmailPreferencesForm } from './email-preferences-form';

describe('the emails I receive', () => {
  const show = async () => {
    const page = await open(EmailPreferencesForm, { path: 'profile', permissions: [] });
    await page.answer('GET', '/account/email-preferences', { reviews: false, messages: true });
    return page;
  };

  it('saves the switch, and sends the other value back as it was', async () => {
    const page = await show();
    page.field('mail-messages').click();
    await page.settle();
    const sent = await page.answer('PUT', '/account/email-preferences', { reviews: false, messages: false });
    expect(sent.body).toEqual({ reviews: false, messages: false });
    expect(page.field('mail-messages').checked).toBe(false);
  });

  it('puts the switch back when saving failed', async () => {
    const page = await show();
    page.field('mail-messages').click();
    await page.settle();
    await page.refuse('PUT', '/account/email-preferences', 500, 'INTERNAL_ERROR');
    expect(page.field('mail-messages').checked).toBe(true);
  });
});
