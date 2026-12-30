import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { of } from 'rxjs';
import { Departure, DepartureRequest, StaffDeparture } from '@core/models/departure';
import { ContentService } from '@core/services/content.service';
import { DeparturesService } from '@core/services/departures.service';
import { Icon } from '@shared/ui/icon';
import { SayPipe } from '@shared/ui/pipes';
import { Toasts } from '@shared/ui/toast';
import { errorKey, fieldErrors } from '@shared/utils/errors';
import { valueOf } from '@shared/utils/resource';
import { fromCentimes, numberOrNull, splitList, textOrNull, toCentimes } from '@shared/utils/format';
import { Message } from '@shared/utils/message';

/** What the API refuses, in this app's words. */
export const DEPARTURE_ERRORS: Record<string, string> = {
  PROVIDER_BUSY: 'DEPARTURES.ERROR_BUSY',
  NOT_FOUND: 'DEPARTURES.ERROR_COOPERATIVE',
  DEPARTURE_LOCKED: 'DEPARTURES.ERROR_LOCKED',
  DEPARTURE_CLOSED: 'DEPARTURES.ERROR_CLOSED',
  DEPARTURE_EMPTY: 'DEPARTURES.ERROR_EMPTY',
  DEPARTURE_LIMIT_REACHED: 'DEPARTURES.ERROR_LIMIT',
};
const DAYS = [1, 2, 3];

/** A cooperative's departure, written by staff. Once someone joined, what they agreed to no longer changes. */
@Component({
  selector: 'app-departure-form',
  imports: [FormsModule, RouterLink, TranslatePipe, Icon, SayPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './departure-form.html',
})
export class DepartureForm implements OnInit {
  private readonly departures = inject(DeparturesService);
  private readonly toasts = inject(Toasts);

  readonly departure = input<Departure | null>(null);
  readonly saved = output<StaffDeparture>();

  private readonly content = inject(ContentService);
  protected readonly cooperativeId = signal('');
  protected readonly artisanId = signal('');
  private readonly published = rxResource({ params: () => (this.departure() ? null : true), stream: ({ params }) => (params ? this.content.cooperatives({ limit: 100 }) : of(null)) });
  protected readonly cooperatives = computed(() => (valueOf(this.published)?.items ?? []).filter((c) => c.publishedAt));
  private readonly members = rxResource({ params: () => this.cooperativeId(), stream: ({ params }) => (params ? this.departures.artisans(params) : of([])) });
  protected readonly artisans = computed(() => valueOf(this.members) ?? []);
  /** Why the form cannot be sent yet, told once the lists are read. */
  protected readonly nonePublished = computed(() => this.published.hasValue() && !this.cooperatives().length);
  protected readonly noArtisan = computed(() => !!this.cooperativeId() && this.members.hasValue() && !this.members.isLoading() && !this.artisans().length);

  protected readonly days = DAYS;
  protected draft = draftOf(null);
  protected readonly steps = signal<{ day: number; title: string; details: string }[]>([]);
  protected readonly errors = signal<Record<string, Message>>({});
  protected readonly saving = signal(false);

  ngOnInit(): void {
    const d = this.departure();
    this.draft = draftOf(d);
    this.steps.set((d?.programme ?? [{ day: 1, title: '', details: null }]).map((s) => ({ ...s, details: s.details ?? '' })));
  }

  protected locked(): boolean {
    return (this.departure()?.peopleCount ?? 0) > 0;
  }

  protected err(field: string): Message {
    return this.errors()[field] ?? '';
  }

  /** A wrong step is told under the programme. */
  protected programmeError(): Message {
    return this.err('programme') || (Object.entries(this.errors()).find(([path]) => path.startsWith('programme'))?.[1] ?? '');
  }

  protected choose(cooperativeId: string): void {
    this.cooperativeId.set(cooperativeId);
    this.artisanId.set('');
  }

  protected addStep(): void {
    this.steps.update((list) => [...list, { day: list.at(-1)?.day ?? 1, title: '', details: '' }]);
  }

  protected removeStep(index: number): void {
    this.steps.update((list) => list.filter((_, i) => i !== index));
  }

  protected submit(): void {
    if (this.saving()) return;
    const f = this.draft;
    const price = toCentimes(f.pricePerPerson);
    if (price === null) {
      this.errors.set({ pricePerPerson: 'DEPARTURES.PRICE_INVALID' });
      return;
    }
    const body: DepartureRequest = {
      title: f.title.trim(),
      description: f.description.trim(),
      city: f.city.trim(),
      meetingPoint: f.meetingPoint.trim(),
      startDate: f.startDate,
      startTime: f.startTime,
      endDate: f.endDate || f.startDate,
      decideBy: f.decideBy,
      minPeople: numberOrNull(f.minPeople),
      maxPeople: numberOrNull(f.maxPeople),
      pricePerPerson: price,
      included: splitList(f.included, /\n/),
      programme: this.steps()
        .filter((s) => s.title.trim())
        .map((s) => ({ day: Number(s.day), title: s.title.trim(), details: textOrNull(s.details) }))
        .sort((a, b) => a.day - b.day),
      languages: splitList(f.languages).map((tag) => tag.toLowerCase()),
    };
    const d = this.departure();
    this.saving.set(true);
    this.errors.set({});
    (d ? this.departures.update(d.id, body) : this.departures.create(this.cooperativeId(), this.artisanId(), body)).subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.toasts.success(d ? 'COMMON.SAVED' : 'DEPARTURES.OPENED');
        this.saved.emit(saved);
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.errors.set(ownFields(fieldErrors(err)));
        this.toasts.error(errorKey(err, DEPARTURE_ERRORS));
      },
    });
  }
}

/** The API names them `departure.title` when it is opened, `title` when it is changed. */
function ownFields(errors: Record<string, Message>): Record<string, Message> {
  return Object.fromEntries(Object.entries(errors).map(([path, message]) => [path.replace(/^departure\./, ''), message]));
}

function draftOf(d: Departure | null) {
  return {
    title: d?.title ?? '',
    description: d?.description ?? '',
    city: d?.city ?? '',
    meetingPoint: d?.meetingPoint ?? '',
    startDate: d?.startDate ?? '',
    startTime: d?.startTime ?? '09:00',
    endDate: d?.endDate ?? '',
    decideBy: d?.decideBy ?? '',
    minPeople: d?.minPeople ?? (4 as number | null),
    maxPeople: d?.maxPeople ?? (10 as number | null),
    pricePerPerson: fromCentimes(d?.pricePerPerson),
    included: (d?.included ?? []).join('\n'),
    languages: (d?.languages ?? []).join(', '),
  };
}
