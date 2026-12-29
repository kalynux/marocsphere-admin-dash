import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { TranslatePipe } from '@ngx-translate/core';
import { StaffProduct } from '@core/models/listing';
import { DurationPipe, MadPipe, NumPipe, WhenPipe } from '@shared/ui/pipes';
import { currentLang } from '@shared/utils/lang';
import { countryName } from '@shared/utils/names';

/** Everything an artisan wrote about a product: what it is, its sale, its workshop, its sustainability. */
@Component({
  selector: 'app-product-details',
  imports: [TranslatePipe, DurationPipe, MadPipe, NumPipe, WhenPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block space-y-6' },
  template: `
    @let p = product();
    <section class="card">
      <h2 class="section-title">{{ 'LISTING.DESCRIPTION' | translate }}</h2>
      <p class="mt-2 whitespace-pre-line break-words text-sm">{{ p.description || ('LISTING.NOT_GIVEN' | translate) }}</p>
      @if (p.manufacturingProcess) {
        <h3 class="mt-4 text-sm font-semibold">{{ 'PRODUCT.MAKING' | translate }}</h3>
        <p class="mt-1 whitespace-pre-line break-words text-sm">{{ p.manufacturingProcess }}</p>
      }
      <dl class="mt-4 space-y-2 border-t border-border pt-4 text-sm">
        <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'LISTINGS.CATEGORY' | translate }}</dt><dd>{{ 'PRODUCT_CATEGORY.' + p.category | translate }}</dd></div>
        <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'PRODUCT.MATERIALS' | translate }}</dt><dd class="break-words text-end">{{ p.materials.join(', ') || '–' }}</dd></div>
      </dl>
    </section>

    <div class="grid gap-6 xl:grid-cols-2">
      <section class="card">
        <h2 class="section-title">{{ 'PRODUCT.SALE' | translate }}</h2>
        @if (p.sale; as s) {
          @if (!s.enabled) { <p class="hint">{{ 'PRODUCT.SALE_OFF' | translate }}</p> }
          <dl class="mt-3 space-y-2 text-sm">
            <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'PRODUCT.PRICE' | translate }}</dt><dd class="tabular-nums">{{ (s.price | mad) || '–' }}</dd></div>
            <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'PRODUCT.STOCK' | translate }}</dt><dd class="tabular-nums">{{ s.stock ?? '–' }}</dd></div>
            <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'PRODUCT.WEIGHT' | translate }}</dt><dd class="tabular-nums">{{ s.weightGrams === null ? '–' : (s.weightGrams | num) + ' g' }}</dd></div>
            <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'PRODUCT.BOX' | translate }}</dt><dd class="tabular-nums">{{ s.lengthCm ?? '–' }} × {{ s.widthCm ?? '–' }} × {{ s.heightCm ?? '–' }} cm</dd></div>
          </dl>
          <h3 class="mt-4 text-sm font-semibold">{{ 'PRODUCT.CUSTOMS' | translate }}</h3>
          @if (s.customs; as c) {
            <dl class="mt-2 space-y-2 text-sm">
              <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'PRODUCT.HS_CODE' | translate }}</dt><dd class="font-mono">{{ c.hsCode || '–' }}</dd></div>
              <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'PRODUCT.CUSTOMS_DESCRIPTION' | translate }}</dt><dd class="break-words text-end">{{ c.description || '–' }}</dd></div>
              <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'PRODUCT.CUSTOMS_MATERIAL' | translate }}</dt><dd class="break-words text-end">{{ c.material || '–' }}</dd></div>
              <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'PRODUCT.ORIGIN' | translate }}</dt><dd>{{ country(c.countryOfOrigin) }}</dd></div>
            </dl>
          } @else {
            <p class="hint">{{ 'PRODUCT.NO_CUSTOMS' | translate }}</p>
          }
        } @else {
          <p class="mt-2 text-sm text-muted-foreground">{{ 'PRODUCT.NO_SALE' | translate }}</p>
        }
      </section>

      <section class="card">
        <h2 class="section-title">{{ 'PRODUCT.WORKSHOP' | translate }}</h2>
        @if (p.workshop; as w) {
          @if (!w.enabled) { <p class="hint">{{ 'PRODUCT.WORKSHOP_OFF' | translate }}</p> }
          <dl class="mt-3 space-y-2 text-sm">
            <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'LISTING.PRICE_PER_PERSON' | translate }}</dt><dd class="tabular-nums">{{ (w.pricePerPerson | mad) || '–' }}</dd></div>
            <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'LISTING.DURATION' | translate }}</dt><dd>{{ (w.durationMinutes | duration) || '–' }}</dd></div>
            <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'LISTING.SEATS' | translate }}</dt><dd class="tabular-nums">{{ w.maxParticipants ?? '–' }}</dd></div>
            <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'LISTING.NOTICE' | translate }}</dt><dd>{{ 'LISTING.HOURS' | translate: { n: w.minNoticeHours } }}</dd></div>
          </dl>
          @if (w.description) { <p class="mt-3 whitespace-pre-line break-words text-sm">{{ w.description }}</p> }
          @if (w.meetingAddress; as a) {
            <h3 class="mt-4 text-sm font-semibold">{{ 'PRODUCT.WORKSHOP_ADDRESS' | translate }}</h3>
            <p class="mt-1 text-sm">{{ a.fullName }}<br />{{ a.line1 }}@if (a.line2) {, {{ a.line2 }}}<br />{{ a.postalCode }} {{ a.city }}, {{ a.countryCode }}<br />{{ a.phone }}</p>
            <p class="hint">{{ 'PRODUCT.WORKSHOP_ADDRESS_HINT' | translate }}</p>
          }
        } @else {
          <p class="mt-2 text-sm text-muted-foreground">{{ 'PRODUCT.NO_WORKSHOP' | translate }}</p>
        }
      </section>
    </div>

    <section class="card">
      <h2 class="section-title">{{ 'SUSTAINABILITY.TITLE' | translate }}</h2>
      @if (p.sustainability; as s) {
        <p class="mt-2 text-sm">
          <span class="font-semibold tabular-nums">{{ 'SUSTAINABILITY.SCORE' | translate: { score: (s.computed.score | num) } }}</span>
          · {{ 'SUSTAINABILITY.BADGE_' + s.computed.badge | translate }} · {{ 'SUSTAINABILITY.ASSESSED' | translate: { at: (s.computed.assessedAt | when) } }}
        </p>
        <div class="mt-4 grid gap-6 sm:grid-cols-2">
          @for (g of answers(); track g.title) {
            <div>
              <h3 class="text-sm font-semibold">{{ g.title | translate }}</h3>
              <dl class="mt-2 space-y-1.5 text-sm">
                @for (r of g.rows; track r.label) {
                  <div class="flex justify-between gap-3">
                    <dt class="text-muted-foreground">{{ r.label | translate }}</dt>
                    <dd class="text-end tabular-nums">
                      @if (r.key) { {{ r.key | translate }} } @else if (r.number !== undefined && r.number !== null) { {{ r.number | num }}{{ r.unit }} } @else { {{ r.text || '–' }} }
                    </dd>
                  </div>
                }
              </dl>
            </div>
          }
        </div>
      } @else {
        <p class="mt-2 text-sm text-muted-foreground">{{ 'SUSTAINABILITY.NONE' | translate }}</p>
      }
    </section>
  `,
})
export class ProductDetails {
  readonly product = input.required<StaffProduct>();
  private readonly lang = currentLang();

  protected country(code: string): string {
    return countryName(code, this.lang());
  }

  protected readonly answers = computed<AnswerGroup[]>(() => {
    const s = this.product().sustainability;
    if (!s) return [];
    const yes = (value: boolean): string => (value ? 'COMMON.YES' : 'COMMON.NO');
    const choice = (family: string, value: string | null): string | undefined => (value ? family + value : undefined);
    const { materials: m, production: p, logistics: l, computed: c } = s;
    return [
      {
        title: 'SUSTAINABILITY.MATERIALS',
        rows: [
          { label: 'SUSTAINABILITY.MAIN_MATERIAL', text: m.mainMaterial },
          { label: 'SUSTAINABILITY.RAW_SOURCE', key: choice('SOURCED.', m.rawMaterialSource) },
          { label: 'SUSTAINABILITY.OTHER_SOURCE', key: choice('SOURCED.', m.materialSource) },
          { label: 'SUSTAINABILITY.NATURAL_DYES', key: yes(m.usesNaturalDyes) },
          { label: 'SUSTAINABILITY.RECYCLED_MATERIALS', key: yes(m.usesRecycledMaterials) },
          { label: 'SUSTAINABILITY.ORGANIC', key: yes(m.usesOrganicMaterials) },
          { label: 'SUSTAINABILITY.RECYCLED_PERCENT', number: m.recycledMaterialPercent, unit: ' %' },
          { label: 'SUSTAINABILITY.LOCAL_PERCENT', number: m.localSourcingPercent, unit: ' %' },
          { label: 'SUSTAINABILITY.WEIGHT', number: m.productWeightKg, unit: ' kg' },
        ],
      },
      {
        title: 'SUSTAINABILITY.PRODUCTION',
        rows: [
          { label: 'SUSTAINABILITY.PRODUCTION_TYPE', key: choice('PRODUCTION_TYPE.', p.productionType) },
          { label: 'SUSTAINABILITY.HOURS', number: p.productionHours, unit: ' h' },
          { label: 'SUSTAINABILITY.ENERGY', key: choice('ENERGY.', p.energySource) },
          { label: 'SUSTAINABILITY.RENEWABLE', key: yes(p.usesRenewableEnergy) },
          { label: 'SUSTAINABILITY.WATER_RECYCLING', key: yes(p.waterRecycling) },
          { label: 'SUSTAINABILITY.WASTE', key: yes(p.recyclesWaste) },
          { label: 'SUSTAINABILITY.WASTE_PERCENT', number: p.wasteRecycledPercent, unit: ' %' },
        ],
      },
      {
        title: 'SUSTAINABILITY.LOGISTICS',
        rows: [
          { label: 'SUSTAINABILITY.PACKAGING', key: choice('PACKAGING.', l.packagingType) },
          { label: 'SUSTAINABILITY.DISTANCE', number: l.transportDistanceKm, unit: ' km' },
          { label: 'SUSTAINABILITY.LOCAL_SUPPLIERS', key: yes(l.usesLocalSuppliers) },
          { label: 'SUSTAINABILITY.REUSE', key: yes(l.usesRecycledMaterialsPractice) },
        ],
      },
      {
        title: 'SUSTAINABILITY.COMPUTED',
        rows: [
          { label: 'SUSTAINABILITY.CARBON', number: c.carbonFootprintKg, unit: ' kg CO₂' },
          { label: 'SUSTAINABILITY.CO2_MATERIALS', number: c.materialCo2, unit: ' kg' },
          { label: 'SUSTAINABILITY.CO2_PRODUCTION', number: c.productionCo2, unit: ' kg' },
          { label: 'SUSTAINABILITY.CO2_TRANSPORT', number: c.transportCo2, unit: ' kg' },
          { label: 'SUSTAINABILITY.CO2_PACKAGING', number: c.packagingCo2, unit: ' kg' },
          { label: 'SUSTAINABILITY.WATER', number: c.waterUsageLiters, unit: ' L' },
        ],
      },
    ];
  });
}

/** One answer: a translated choice (`key`), a number with its unit, or the artisan's own words. */
interface Answer {
  label: string;
  key?: string;
  number?: number | null;
  unit?: string;
  text?: string | null;
}
interface AnswerGroup {
  title: string;
  rows: Answer[];
}
