import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Api, Page, Query } from '../api/api';
import { Cooperative, CooperativeLicence, CooperativePageRequest, CooperativeSheet, ImportResult, Landmark, LandmarkRequest } from '../models/admin';

/** Landmarks (one by one or by CSV) and cooperatives. */
@Injectable({ providedIn: 'root' })
export class ContentService {
  private readonly api = inject(Api);

  landmarks(query: Query): Observable<Page<Landmark>> {
    return this.api.page<Landmark>('/admin/landmarks', query);
  }

  landmark(id: string): Observable<Landmark> {
    return this.api.get<Landmark>(`/admin/landmarks/${id}`);
  }

  createLandmark(body: LandmarkRequest): Observable<Landmark> {
    return this.api.post<Landmark>('/admin/landmarks', body);
  }

  /** Replaces every field. */
  updateLandmark(id: string, body: LandmarkRequest): Observable<Landmark> {
    return this.api.put<Landmark>(`/admin/landmarks/${id}`, body);
  }

  deleteLandmark(id: string): Observable<null> {
    return this.api.delete(`/admin/landmarks/${id}`);
  }

  /** All or nothing: a wrong line imports nothing (`LANDMARK_IMPORT_INVALID`, `details.lines`). */
  importLandmarks(file: File): Observable<ImportResult> {
    const form = new FormData();
    form.append('file', file);
    return this.api.post<ImportResult>('/admin/landmarks/import-csv', form);
  }

  zones(): Observable<{ zone: string; count: number }[]> {
    return this.api.get<{ zone: string; count: number }[]>('/public/landmarks/zones');
  }

  cooperatives(query: Query): Observable<Page<Cooperative>> {
    return this.api.page<Cooperative>('/admin/cooperatives', query);
  }

  createCooperative(name: string, city: string | null): Observable<Cooperative> {
    return this.api.post<Cooperative>('/admin/cooperatives', { name, city });
  }

  updateCooperative(id: string, name: string, city: string | null): Observable<Cooperative> {
    return this.api.put<Cooperative>(`/admin/cooperatives/${id}`, { name, city });
  }

  /** One cooperative with its page, for the site. Every change below answers it as it is then. */
  cooperative(id: string): Observable<CooperativeSheet> {
    return this.api.get(`/admin/cooperatives/${id}`);
  }

  writeCooperativePage(id: string, body: CooperativePageRequest): Observable<CooperativeSheet> {
    return this.api.put(`/admin/cooperatives/${id}/page`, body);
  }

  publishCooperative(id: string): Observable<CooperativeSheet> {
    return this.api.put(`/admin/cooperatives/${id}/publication`, {});
  }

  unpublishCooperative(id: string): Observable<CooperativeSheet> {
    return this.api.delete(`/admin/cooperatives/${id}/publication`);
  }

  setCooperativeCover(id: string, file: File): Observable<CooperativeSheet> {
    const form = new FormData();
    form.append('file', file);
    return this.api.put(`/admin/cooperatives/${id}/cover`, form);
  }

  removeCooperativeCover(id: string): Observable<CooperativeSheet> {
    return this.api.delete(`/admin/cooperatives/${id}/cover`);
  }

  addLicence(id: string, body: Pick<CooperativeLicence, 'kind' | 'name' | 'number' | 'issuer' | 'expiresOn'>): Observable<CooperativeSheet> {
    return this.api.post(`/admin/cooperatives/${id}/licences`, body);
  }

  removeLicence(id: string, licenceId: string): Observable<CooperativeSheet> {
    return this.api.delete(`/admin/cooperatives/${id}/licences/${licenceId}`);
  }

  /** Only after reading the paper itself. */
  verifyLicence(id: string, licenceId: string): Observable<CooperativeSheet> {
    return this.api.put(`/admin/cooperatives/${id}/licences/${licenceId}/verification`, {});
  }

  unverifyLicence(id: string, licenceId: string): Observable<CooperativeSheet> {
    return this.api.delete(`/admin/cooperatives/${id}/licences/${licenceId}/verification`);
  }

  /** Only one with no artisans (`COOPERATIVE_IN_USE` otherwise). */
  deleteCooperative(id: string): Observable<null> {
    return this.api.delete(`/admin/cooperatives/${id}`);
  }

  /** Moves every artisan of `id` into `intoId`, then deletes `id`. */
  mergeCooperative(id: string, intoId: string): Observable<Cooperative> {
    return this.api.post<Cooperative>(`/admin/cooperatives/${id}/merge`, { intoId });
  }
}
