import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Api } from '../api/api';

/** What the owner may turn off, and the app then hides. */
export type Feature = 'PRICE_PREDICTIONS';

interface PlatformInfo {
  /** The stand-ins in use (`PAYMENTS`, `SHIPPING`, `ASSISTANT`…). */
  simulated: readonly string[];
  disabled: readonly string[];
}

/**
 * What this deployment runs (`GET /api/public/platform`), asked once. When the call fails nothing
 * is simulated and nothing is off: a function that is off then says so itself.
 */
@Injectable({ providedIn: 'root' })
export class Platform {
  private readonly info = signal<PlatformInfo>({ simulated: [], disabled: [] });
  readonly simulated = computed(() => new Set(this.info().simulated));
  readonly disabled = computed(() => new Set(this.info().disabled));

  /** Resolves once the answer (or its failure) is known. */
  readonly ready: Promise<void> = firstValueFrom(inject(Api).get<Partial<PlatformInfo>>('/public/platform'))
    .then((p) => this.info.set({ simulated: p.simulated ?? [], disabled: p.disabled ?? [] }))
    .catch(() => undefined);
}
