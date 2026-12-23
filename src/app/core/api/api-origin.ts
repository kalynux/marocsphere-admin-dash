import { InjectionToken } from '@angular/core';
import { environment } from '@env/environment';

/** The API origin requests go to, without `/api` (a token, so tests can point it elsewhere). */
export const API_ORIGIN = new InjectionToken<string>('API_ORIGIN', {
  providedIn: 'root',
  factory: () => environment.apiUrl,
});
