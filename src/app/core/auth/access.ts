import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Api } from '../api/api';
import { MyPermissions } from '../models/account';

/**
 * What the signed-in member may do: their level and effective permissions
 * (`GET /api/account/permissions`, D-64). The app hides what is not in the list; the server
 * checks every call anyway. Asked after sign-in and again after any `403`, since a SUPER_ADMIN
 * may change someone's matrix while they work (it applies from their next request).
 */
@Injectable({ providedIn: 'root' })
export class Access {
  private readonly api = inject(Api);

  readonly mine = signal<MyPermissions | null>(null);
  readonly permissions = computed(() => new Set(this.mine()?.permissions ?? []));
  readonly level = computed(() => this.mine()?.level ?? null);
  private loading: Promise<MyPermissions | null> | null = null;

  can(permission: string): boolean {
    return this.permissions().has(permission);
  }

  canAny(...permissions: string[]): boolean {
    const held = this.permissions();
    return permissions.some((p) => held.has(p));
  }

  /** Loads the permissions once; {@link refresh} asks again. */
  ready(): Promise<MyPermissions | null> {
    if (this.mine()) return Promise.resolve(this.mine());
    return this.refresh();
  }

  refresh(): Promise<MyPermissions | null> {
    this.loading ??= firstValueFrom(this.api.get<MyPermissions>('/account/permissions'))
      .then((p) => {
        this.mine.set(p);
        return p;
      })
      .catch(() => this.mine())
      .finally(() => (this.loading = null));
    return this.loading;
  }

  clear(): void {
    this.mine.set(null);
  }
}
