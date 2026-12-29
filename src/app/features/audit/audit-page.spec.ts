import { Type } from '@angular/core';
import { open } from '../../testing/page';
import { AuditPage, actionName, dayEnd, dayStart } from './audit-page';

describe('the audit log', () => {
  const entry = (id: string, method: string, route: string, change: Record<string, unknown> = {}) => ({
    id, method, route,
    at: '2026-12-29T10:00:00Z',
    actor: { id: 'u1', role: 'ADMIN', firstName: 'Amina', lastName: 'Admin', email: 'amina@example.com' },
    targetId: 'x1',
    pathVariables: { id: 'x1' },
    permissions: ['REPORTED_CONVERSATIONS_VIEW'],
    status: 200,
    requestId: 'r1',
    details: null,
    ...change,
  });

  it('names an action after its method and route', () => {
    expect(actionName('POST', '/api/admin/payouts/{id}/mark-paid')).toBe('POST_PAYOUTS_ID_MARK_PAID');
    expect(actionName('POST', '/api/admin/payouts')).toBe('POST_PAYOUTS');
  });

  it('says what was done, readings included, and shows an unknown action as it is', async () => {
    const page = await open(AuditPage as Type<unknown>, { path: 'audit', permissions: ['AUDIT_VIEW'] });
    await page.answer('GET', '/admin/audit', [
      entry('1', 'GET', '/api/admin/report-cases/{id}/messages'),
      entry('2', 'POST', '/api/admin/something-new'),
      entry('3', 'DELETE', '/api/admin/clients/{id}', { actor: { id: 'u2', role: 'SUPER_ADMIN', firstName: null, lastName: null, email: 'closed-u2@example.com' } }),
    ], 3);
    for (const text of ['Read the conversation of a reported message', 'POST /api/admin/something-new', 'Closed a client’s account', 'Super admin']) expect(page.text).toContain(text);
    expect(page.text).not.toContain('closed-u2@example.com');
  });
});

describe('audit day bounds', () => {
  it('starts a day at midnight in Morocco', () => {
    expect(dayStart('2026-12-23')).toBe('2026-12-22T23:00:00.000Z');
    expect(dayEnd('2026-12-23')).toBe('2026-12-23T23:00:00.000Z');
  });

  it('ignores anything but a date', () => {
    expect(dayStart('')).toBeUndefined();
    expect(dayEnd('23/12/2026')).toBeUndefined();
  });
});
