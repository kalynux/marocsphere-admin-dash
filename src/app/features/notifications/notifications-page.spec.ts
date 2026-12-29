import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { open } from '../../testing/page';
import { NotificationsPage } from './notifications-page';

const notification = (change: Record<string, unknown> = {}) => ({
  id: 'n1',
  kind: 'MESSAGE_RECEIVED',
  category: 'MESSAGE',
  title: 'Nouveau message',
  message: 'Vous avez un message',
  data: { conversationId: 'c1', conversationType: 'SUPPORT', senderName: 'Sam Client', preview: 'Hello again' },
  refType: 'CONVERSATION',
  refId: 'c1',
  read: false,
  readAt: null,
  createdAt: '2026-12-29T10:00:00Z',
  ...change,
});
const show = async (items: unknown[]) => {
  const page = await open(NotificationsPage as Type<unknown>, { path: 'notifications', role: 'SUPPORT' });
  await page.answer('GET', '/account/notifications', items, items.length);
  return page;
};

describe('the notifications of an agent', () => {
  it('writes the text of a message, and keeps the server’s for a kind it does not know', async () => {
    const page = await show([notification(), notification({ id: 'n2', kind: 'SOMETHING_NEW' })]);
    for (const text of ['Sam Client wrote to you again', 'Hello again', 'Nouveau message', 'Vous avez un message']) expect(page.text).toContain(text);
  });

  it('marks it read and opens its conversation', async () => {
    const page = await show([notification()]);
    page.element.querySelector<HTMLElement>('li button')!.click();
    await page.settle();
    await page.answer('PATCH', '/account/notifications/n1/read', notification({ read: true }));
    expect(TestBed.inject(Router).url).toBe('/inbox?conversation=c1');
  });

  it('says when there is none', async () => {
    expect((await show([])).text).toContain('Nothing for you yet.');
  });
});
