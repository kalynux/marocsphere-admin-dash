import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Api, Query } from '../api/api';
import { MoneyStats, PriceEvolution, PricingCategory, Stats } from '../models/admin';

/** The platform's figures (counted on each call) and the price predictions (n8n, D-62). */
@Injectable({ providedIn: 'root' })
export class InsightsService {
  private readonly api = inject(Api);

  stats(): Observable<Stats> {
    return this.api.get<Stats>('/admin/stats');
  }

  /** The money of a period (days, both included). Without dates, the last twelve months. */
  money(from?: string, to?: string): Observable<MoneyStats> {
    return this.api.get<MoneyStats>('/admin/stats/money', { from, to });
  }

  cities(): Observable<string[]> {
    return this.api.get<string[]>('/admin/pricing/cities');
  }

  categories(): Observable<PricingCategory[]> {
    return this.api.get<PricingCategory[]>('/admin/pricing/categories');
  }

  tiers(): Observable<string[]> {
    return this.api.get<string[]>('/admin/pricing/tiers');
  }

  evolution(query: Query): Observable<PriceEvolution> {
    return this.api.get<PriceEvolution>('/admin/pricing/evolution', query);
  }
}
