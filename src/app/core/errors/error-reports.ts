import { HttpErrorResponse } from '@angular/common/http';
import { environment } from '@env/environment';
import { ApiError } from '../api/api-error';

/** Written in the bundle when the image is built (`--define`, see the Dockerfile): `sha-1a2b3c4`. */
declare const APP_RELEASE: string | undefined;

export interface ErrorReport {
  name: string;
  message?: string;
  stack?: string;
  requestId?: string | null;
}

interface Setting {
  /** False on a developer's computer, which sends nothing. */
  hosted: boolean;
  release: string;
  page: () => string;
  send: (body: Record<string, string>) => void;
}

/**
 * Tells the team about an error the code did not expect (`POST /api/public/error-reports`). The
 * same error is told once per page view; a report that fails is forgotten, never tried again.
 */
export function reporter({ hosted, release, page, send }: Setting): (report: ErrorReport) => void {
  let seen = new Set<string>();
  let seenOn = '';
  return (report) => {
    if (!hosted) return;
    const path = page();
    if (path !== seenOn) {
      seen = new Set();
      seenOn = path;
    }
    const key = `${report.name}|${report.message}|${report.stack?.split('\n')[1] ?? ''}`;
    if (seen.has(key)) return;
    seen.add(key);
    // A text over its limit is refused by the API, not cut.
    const body: Record<string, string | undefined> = {
      app: 'ADMIN',
      name: report.name.trim().slice(0, 100) || 'Error',
      message: report.message?.slice(0, 2_000),
      stack: report.stack?.slice(0, 16_000),
      page: path.slice(0, 500),
      requestId: word(report.requestId),
      release: word(release),
    };
    send(Object.fromEntries(Object.entries(body).filter((entry): entry is [string, string] => !!entry[1])));
  };
}

/** An exception as a report, or `null` when it is not the code's fault: no network, a call given up, an answer of the API. */
export function reportOf(error: unknown): ErrorReport | null {
  // The interceptor reports the API's own failures (500 and over); under that, the pages say what happened.
  if (error instanceof ApiError || error instanceof HttpErrorResponse) return null;
  if (error instanceof DOMException && error.name === 'AbortError') return null;
  if (error instanceof Error) return { name: error.name, message: error.message, stack: error.stack };
  return { name: 'Error', message: String(error) };
}

function word(text: string | null | undefined): string | undefined {
  return text && /^[A-Za-z0-9._-]{1,64}$/.test(text) ? text : undefined;
}

/** This app's reporter. A plain `fetch`: through the app's own client, a failed report could cause another one. */
export const report = reporter({
  hosted: environment.production && !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname),
  release: typeof APP_RELEASE === 'undefined' ? '' : APP_RELEASE,
  page: () => location.pathname,
  send: (body) => {
    fetch(`${environment.apiUrl}/api/public/error-reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'omit',
      keepalive: true,
      body: JSON.stringify(body),
    }).catch(() => undefined);
  },
});

/** What the Content-Security-Policy blocked, but for the visitor's own browser extensions. */
export function reportBlocked(e: Pick<SecurityPolicyViolationEvent, 'sourceFile' | 'blockedURI' | 'effectiveDirective'>): ErrorReport | null {
  const extension = /^(chrome|moz|safari-web)-extension/;
  if (extension.test(e.sourceFile) || extension.test(e.blockedURI)) return null;
  // The address without its path: it may hold something personal.
  const blocked = URL.canParse(e.blockedURI) ? new URL(e.blockedURI).origin : e.blockedURI;
  return { name: 'ContentSecurityPolicyViolation', message: `${e.effectiveDirective} blocked ${blocked}` };
}
