import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { StaffExperience } from '@core/models/listing';
import { DurationPipe, MadPipe } from '@shared/ui/pipes';
import { currentLang } from '@shared/utils/lang';
import { languageName } from '@shared/utils/names';

/** Everything a guide wrote about an experience. */
@Component({
  selector: 'app-experience-details',
  imports: [TranslatePipe, DurationPipe, MadPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block space-y-6' },
  template: `
    @let e = experience();
    <section class="card">
      <h2 class="section-title">{{ 'LISTING.DESCRIPTION' | translate }}</h2>
      <p class="mt-2 whitespace-pre-line break-words text-sm">{{ e.description || ('LISTING.NOT_GIVEN' | translate) }}</p>
      @if (e.program) {
        <h3 class="mt-4 text-sm font-semibold">{{ 'EXPERIENCE.PROGRAM' | translate }}</h3>
        <p class="mt-1 whitespace-pre-line break-words text-sm">{{ e.program }}</p>
      }
      @if (e.included.length || e.notIncluded.length) {
        <div class="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <h3 class="text-sm font-semibold">{{ 'EXPERIENCE.INCLUDED' | translate }}</h3>
            <ul class="mt-1 list-disc ps-5 text-sm">@for (i of e.included; track $index) { <li>{{ i }}</li> }</ul>
          </div>
          <div>
            <h3 class="text-sm font-semibold">{{ 'EXPERIENCE.NOT_INCLUDED' | translate }}</h3>
            <ul class="mt-1 list-disc ps-5 text-sm">@for (i of e.notIncluded; track $index) { <li>{{ i }}</li> }</ul>
          </div>
        </div>
      }
    </section>
    <section class="card">
      <h2 class="section-title">{{ 'EXPERIENCE.PRACTICAL' | translate }}</h2>
      <dl class="mt-3 space-y-2 text-sm">
        <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'LISTINGS.CATEGORY' | translate }}</dt><dd>{{ 'EXPERIENCE_CATEGORY.' + e.category | translate }}</dd></div>
        <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'LISTING.PRICE_PER_PERSON' | translate }}</dt><dd class="tabular-nums">{{ (e.pricePerPerson | mad) || '–' }}</dd></div>
        <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'LISTING.DURATION' | translate }}</dt><dd>{{ (e.durationMinutes | duration) || '–' }}</dd></div>
        <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'LISTING.SEATS' | translate }}</dt><dd class="tabular-nums">{{ e.maxParticipants ?? '–' }}</dd></div>
        <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'LISTING.NOTICE' | translate }}</dt><dd>{{ 'LISTING.HOURS' | translate: { n: e.minNoticeHours } }}</dd></div>
        <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'EXPERIENCE.LANGUAGES' | translate }}</dt><dd class="text-end">{{ languages() || '–' }}</dd></div>
        <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'EXPERIENCE.CITY' | translate }}</dt><dd>{{ e.city || '–' }}</dd></div>
        <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'EXPERIENCE.MEETING_POINT' | translate }}</dt><dd class="break-words text-end">{{ e.meetingPoint || '–' }}</dd></div>
      </dl>
    </section>
  `,
})
export class ExperienceDetails {
  readonly experience = input.required<StaffExperience>();
  private readonly lang = currentLang();
  protected readonly languages = computed(() =>
    this.experience()
      .languages.map((l) => languageName(l, this.lang()))
      .join(', '),
  );
}
