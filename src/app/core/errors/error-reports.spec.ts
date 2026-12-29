import { ApiError } from '../api/api-error';
import { reportBlocked, reportOf, reporter } from './error-reports';

describe('error reports', () => {
  const start = (hosted = true) => {
    const sent: Record<string, string>[] = [];
    const place = { path: '/orders/o1' };
    return { sent, place, report: reporter({ hosted, release: 'sha-1a2b3c4', page: () => place.path, send: (body) => sent.push(body) }) };
  };

  it('sends nothing from a developer’s computer', () => {
    const { sent, report } = start(false);
    report({ name: 'TypeError' });
    expect(sent).toEqual([]);
  });

  it('tells the same error once per page view', () => {
    const { sent, place, report } = start();
    for (let i = 0; i < 3; i++) report({ name: 'TypeError', message: 'x is undefined' });
    expect(sent).toEqual([{ app: 'ADMIN', name: 'TypeError', message: 'x is undefined', page: '/orders/o1', release: 'sha-1a2b3c4' }]);
    place.path = '/orders/o2';
    report({ name: 'TypeError', message: 'x is undefined' });
    expect(sent).toHaveLength(2);
  });

  it('cuts what the API would refuse', () => {
    const { sent, report } = start();
    report({ name: 'E'.repeat(150), message: 'm'.repeat(3_000), stack: 's'.repeat(20_000), requestId: 'not an id!' });
    expect([sent[0]['name'].length, sent[0]['message'].length, sent[0]['stack'].length]).toEqual([100, 2_000, 16_000]);
    expect(sent[0]['requestId']).toBeUndefined();
  });

  it('leaves out what is not the code’s fault', () => {
    expect(reportOf(new ApiError('VALIDATION_ERROR', 'No', 400))).toBeNull();
    expect(reportOf(new ApiError('NETWORK_ERROR', 'No network', 0))).toBeNull();
    expect(reportOf(new DOMException('Given up', 'AbortError'))).toBeNull();
    expect(reportOf(new TypeError('x is undefined'))).toMatchObject({ name: 'TypeError', message: 'x is undefined' });
  });

  it('says which address the policy blocked, without its path, and ignores extensions', () => {
    const blocked = (blockedURI: string, sourceFile = '') => reportBlocked({ blockedURI, sourceFile, effectiveDirective: 'img-src' });
    expect(blocked('https://example.com/someone/photo.png')?.message).toBe('img-src blocked https://example.com');
    expect(blocked('inline')?.message).toBe('img-src blocked inline');
    expect(blocked('https://example.com', 'chrome-extension://abc/x.js')).toBeNull();
  });
});
