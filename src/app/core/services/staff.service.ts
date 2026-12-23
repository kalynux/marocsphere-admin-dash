import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Api, Page, Query } from '../api/api';
import { AccountFields } from '../models/account';
import { AuditEntry, PermissionMatrix, StaffMember, SupportAgent } from '../models/admin';

/**
 * The team (`/api/admin/staff`, D-65): every staff role, by account id. Support agents are
 * created and edited at `/api/admin/support-agents` (they have a profile, by profile id), and
 * listed, suspended and closed here like the others.
 */
@Injectable({ providedIn: 'root' })
export class StaffService {
  private readonly api = inject(Api);

  list(query: Query): Observable<Page<StaffMember>> {
    return this.api.page<StaffMember>('/admin/staff', query);
  }

  get(id: string): Observable<StaffMember> {
    return this.api.get<StaffMember>(`/admin/staff/${id}`);
  }

  /** A SUPER_ADMIN, ADMIN or ADMIN_DATA. */
  create(body: { role: string; account: unknown }): Observable<StaffMember> {
    return this.api.post<StaffMember>('/admin/staff', body);
  }

  update(id: string, identity: AccountFields): Observable<StaffMember> {
    return this.api.put<StaffMember>(`/admin/staff/${id}`, identity);
  }

  suspend(id: string, reason: string | null): Observable<StaffMember> {
    return this.api.post<StaffMember>(`/admin/staff/${id}/suspend`, reason ? { reason } : {});
  }

  reactivate(id: string): Observable<StaffMember> {
    return this.api.post<StaffMember>(`/admin/staff/${id}/reactivate`);
  }

  close(id: string): Observable<null> {
    return this.api.delete(`/admin/staff/${id}`);
  }

  matrix(id: string): Observable<PermissionMatrix> {
    return this.api.get<PermissionMatrix>(`/admin/staff/${id}/permissions`);
  }

  /** The whole wanted state: `{ grants: [], revocations: [] }` puts back the level's defaults. */
  saveMatrix(id: string, grants: string[], revocations: string[]): Observable<PermissionMatrix> {
    return this.api.put<PermissionMatrix>(`/admin/staff/${id}/permissions`, { grants, revocations });
  }

  agents(query: Query): Observable<Page<SupportAgent>> {
    return this.api.page<SupportAgent>('/admin/support-agents', query);
  }

  createAgent(body: unknown): Observable<SupportAgent> {
    return this.api.post<SupportAgent>('/admin/support-agents', body);
  }

  updateAgent(profileId: string, body: unknown): Observable<SupportAgent> {
    return this.api.put<SupportAgent>(`/admin/support-agents/${profileId}`, body);
  }

  audit(query: Query): Observable<Page<AuditEntry>> {
    return this.api.page<AuditEntry>('/admin/audit', query);
  }
}
