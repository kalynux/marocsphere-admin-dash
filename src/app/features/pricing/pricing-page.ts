import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { forkJoin } from 'rxjs';
import { PriceEvolution } from '@core/models/admin';
import { ApiError } from '@core/api/api-error';
import { InsightsService } from '@core/services/insights.service';
import { Platform } from '@core/services/platform.service';
import { LineChart, LinePoint } from '@shared/ui/charts/line-chart';
import { LabelPipe, MadPipe, SayPipe, labelOf } from '@shared/ui/pipes';
import { StateView } from '@shared/ui/state';
import { errorKey, fieldErrors } from '@shared/utils/errors';
import { formatMad, localeOf, toCentimes } from '@shared/utils/format';
import { currentLang } from '@shared/utils/lang';
import { Message } from '@shared/utils/message';
import { valueOf } from '@shared/utils/resource';

function month(offset: number): string {
  const d = new Date();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + offset);
  return d.toISOString().slice(0, 7);
}

type PricingProblem = 'order' | 'length' | 'reference';

/** What the API would refuse: at most 36 months, and a price from 0.01 to 1,000,000 MAD (empty: the default one). */
export function pricingProblem(f: { from: string; to: string; reference: string }): PricingProblem | null {
  const months = (m: string) => Number(m.slice(0, 4)) * 12 + Number(m.slice(5, 7));
  const length = months(f.to) - months(f.from) + 1;
  if (length < 1) return 'order';
  if (length > 36) return 'length';
  if (!f.reference.trim()) return null;
  const price = toCentimes(f.reference);
  return price === null || price < 1 || price > 100_000_000 ? 'reference' : null;
}

function isOff(e: unknown): boolean {
  return !!e && ApiError.from(e).code === 'PRICING_DISABLED';
}

/**
 * Predicted prices month by month for one item in one city (D-62: from an n8n workflow; a fake
 * in development). Missing months are gaps in the line, never zeros.
 */
@Component({
  selector: 'app-pricing-page',
  imports: [FormsModule, TranslatePipe, LineChart, LabelPipe, MadPipe, StateView, SayPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="page-title">{{ 'PRICING.TITLE' | translate }}</h1>
    <p class="mt-1 text-sm text-muted-foreground">{{ 'PRICING.SUBTITLE' | translate }}</p>

    @if (examples()) {
      <p class="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900" role="note">{{ 'PRICING.EXAMPLES' | translate }}</p>
    }

    @if (off()) {
      <div class="mt-6"><app-state kind="empty" message="PRICING.OFF" /></div>
    } @else if (lists.isLoading()) {
      <app-state kind="loading" />
    } @else if (lists.error()) {
      <div class="mt-6"><app-state kind="error" [message]="listsError()" (retry)="lists.reload()" /></div>
    } @else {
      <form class="card mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" (ngSubmit)="show()">
        <div>
          <label class="label" for="city">{{ 'PRICING.CITY' | translate }}</label>
          <select id="city" name="city" class="input" [(ngModel)]="form.city">
            @for (c of cities(); track c) { <option [value]="c">{{ c }}</option> }
          </select>
          @if (errors()['city']) { <p class="field-error">{{ errors()['city'] | say }}</p> }
        </div>
        <div>
          <label class="label" for="category">{{ 'PRICING.CATEGORY' | translate }}</label>
          <select id="category" name="category" class="input" [ngModel]="form.category" (ngModelChange)="setCategory($event)">
            @for (c of categories(); track c.name) { <option [value]="c.name">{{ c.name | label: 'PRICE_CATEGORY.' }}</option> }
          </select>
          @if (errors()['category']) { <p class="field-error">{{ errors()['category'] | say }}</p> }
        </div>
        <div>
          <label class="label" for="item">{{ 'PRICING.ITEM' | translate }}</label>
          <select id="item" name="item" class="input" [(ngModel)]="form.item">
            @for (i of items(); track i) { <option [value]="i">{{ i | label: 'PRICE_ITEM.' }}</option> }
          </select>
          @if (errors()['item']) { <p class="field-error">{{ errors()['item'] | say }}</p> }
        </div>
        <div>
          <label class="label" for="tier">{{ 'PRICING.TIER' | translate }}</label>
          <select id="tier" name="tier" class="input" [(ngModel)]="form.tier">
            @for (t of tiers(); track t) { <option [value]="t">{{ t | label: 'PRICE_TIER.' }}</option> }
          </select>
        </div>
        <div>
          <label class="label" for="from">{{ 'PRICING.FROM' | translate }}</label>
          <input id="from" name="from" type="month" class="input" required [(ngModel)]="form.from" />
          @if (errors()['from']) { <p class="field-error">{{ errors()['from'] | say }}</p> }
        </div>
        <div>
          <label class="label" for="to">{{ 'PRICING.TO' | translate }}</label>
          <input id="to" name="to" type="month" class="input" required [(ngModel)]="form.to" />
          @if (problem() === 'order') { <p class="field-error">{{ 'PRICING.ORDER_INVALID' | translate }}</p> }
          @if (problem() === 'length') { <p class="field-error">{{ 'PRICING.LENGTH_INVALID' | translate }}</p> }
          @if (errors()['to']) { <p class="field-error">{{ errors()['to'] | say }}</p> }
        </div>
        <div>
          <label class="label" for="ref">{{ 'PRICING.REFERENCE' | translate }}</label>
          <input id="ref" name="ref" class="input" inputmode="decimal" [(ngModel)]="form.reference" />
          <p class="hint">{{ 'PRICING.REFERENCE_HINT' | translate }}</p>
          @if (problem() === 'reference') { <p class="field-error">{{ 'PRICING.REFERENCE_INVALID' | translate }}</p> }
          @if (errors()['referencePrice']) { <p class="field-error">{{ errors()['referencePrice'] | say }}</p> }
        </div>
        <div class="flex items-end">
          <button type="submit" class="btn-primary w-full" [disabled]="loading()">{{ (loading() ? 'COMMON.LOADING' : 'PRICING.SHOW') | translate }}</button>
        </div>
      </form>

      @if (error()) {
        <div class="mt-6"><app-state kind="error" [message]="error()" (retry)="show()" /></div>
      } @else if (result(); as r) {
        <section class="card mt-6">
          <div class="flex flex-wrap items-baseline justify-between gap-2">
            <h2 class="text-sm font-semibold">{{ r.item | label: 'PRICE_ITEM.' }} · {{ r.city }} · {{ r.tier | label: 'PRICE_TIER.' }}</h2>
            <p class="text-xs text-muted-foreground">{{ 'PRICING.REFERENCE_IS' | translate: { price: (r.referencePrice | mad) } }}</p>
          </div>
          @if (known() === 0) {
            <p class="mt-4 text-sm text-muted-foreground">{{ 'PRICING.NO_VALUES' | translate }}</p>
          } @else {
            <app-line-chart
              [points]="points()"
              [format]="money"
              [reference]="r.referencePrice"
              referenceLabel="PRICING.REFERENCE_LINE"
              column="PRICING.MONTH"
              valueLabel="PRICING.PRICE"
              [summary]="summary()"
            />
            @if (confidence(); as c) {
              <p class="mt-2 text-xs text-muted-foreground">
                {{ (c.low === c.high ? 'PRICING.CONFIDENCE' : 'PRICING.CONFIDENCE_RANGE') | translate: c }}
                @if (region()) { · {{ 'PRICING.REGION' | translate: { region: region() } }} }
              </p>
            }
            @if (known() < points().length) {
              <p class="mt-2 text-xs text-muted-foreground">{{ 'PRICING.GAPS' | translate: { count: points().length - known() } }}</p>
            }
          }
        </section>
      }
    }
  `,
})
export class PricingPage {
  private readonly insights = inject(InsightsService);
  private readonly translate = inject(TranslateService);
  private readonly lang = currentLang();

  protected readonly lists = rxResource({
    stream: () => forkJoin({ cities: this.insights.cities(), categories: this.insights.categories(), tiers: this.insights.tiers() }),
  });
  protected readonly listsError = computed(() => (this.lists.error() ? errorKey(this.lists.error()) : ''));
  /** The owner turned the predictions off after the menu was drawn: trying again changes nothing. */
  protected readonly off = computed(() => isOff(this.lists.error()) || isOff(this.failure()));
  private readonly platform = inject(Platform);
  protected readonly examples = computed(() => this.platform.simulated().has('ASSISTANT'));
  private readonly failure = signal<unknown>(null);
  protected readonly cities = computed(() => valueOf(this.lists)?.cities ?? []);
  protected readonly categories = computed(() => valueOf(this.lists)?.categories ?? []);
  protected readonly tiers = computed(() => valueOf(this.lists)?.tiers ?? []);
  protected form = { city: '', category: '', item: '', tier: 'Standard', from: month(0), to: month(11), reference: '120' };
  private readonly category = signal('');
  protected readonly items = computed(() => this.categories().find((c) => c.name === this.category())?.items ?? []);

  protected readonly result = signal<PriceEvolution | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly errors = signal<Record<string, Message>>({});
  protected readonly problem = signal<PricingProblem | null>(null);
  /** How sure the service is of the months it gave, in percent. */
  protected readonly confidence = computed(() => {
    const all = (this.result()?.months ?? []).flatMap((m) => (m.price === null || m.confidence === null ? [] : [Math.round(m.confidence * 100)]));
    return all.length ? { low: Math.min(...all), high: Math.max(...all) } : null;
  });
  protected readonly region = computed(() => [...new Set((this.result()?.months ?? []).flatMap((m) => m.region ?? []))].join(', '));

  protected readonly points = computed<LinePoint[]>(() => {
    const r = this.result();
    const lang = this.lang();
    if (!r) return [];
    const format = new Intl.DateTimeFormat(localeOf(lang), { month: 'short', year: '2-digit', timeZone: 'UTC' });
    return r.months.map((m) => ({ key: m.month, label: format.format(new Date(m.month + '-01T00:00:00Z')), value: m.price }));
  });
  protected readonly known = computed(() => this.points().filter((p) => p.value !== null).length);
  protected readonly money = (centimes: number) => formatMad(centimes, localeOf(this.lang()));
  protected readonly summary = computed(() => {
    const r = this.result();
    this.lang();
    return r ? this.translate.instant('PRICING.SUMMARY', { item: labelOf(this.translate, 'PRICE_ITEM.', r.item), city: r.city, count: this.known() }) : '';
  });

  constructor() {
    // Defaults once the lists are known: the first of each.
    effect(() => {
      const lists = valueOf(this.lists);
      if (!lists) return;
      untracked(() => {
        if (!this.form.city) this.form.city = lists.cities[0] ?? '';
        if (!this.form.category) this.setCategory(lists.categories[0]?.name ?? '');
      });
    });
  }

  protected setCategory(name: string): void {
    this.form.category = name;
    this.category.set(name);
    this.form.item = this.items()[0] ?? '';
  }

  protected show(): void {
    const f = this.form;
    if (this.loading() || !f.city || !f.item) return;
    this.problem.set(pricingProblem(f));
    if (this.problem()) return;
    this.loading.set(true);
    this.error.set('');
    this.failure.set(null);
    this.errors.set({});
    this.insights
      .evolution({ city: f.city, category: f.category, item: f.item, tier: f.tier, from: f.from, to: f.to, referencePrice: toCentimes(f.reference) ?? undefined })
      .subscribe({
        next: (r) => {
          this.loading.set(false);
          this.result.set(r);
        },
        error: (e: unknown) => {
          this.loading.set(false);
          this.failure.set(e);
          const fields = fieldErrors(e);
          if (Object.keys(fields).length) this.errors.set(fields);
          else this.error.set(errorKey(e));
        },
      });
  }

}
