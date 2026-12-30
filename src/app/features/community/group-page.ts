import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { of } from 'rxjs';
import { ApiError } from '@core/api/api-error';
import { Access } from '@core/auth/access';
import { GroupChange, InterestGroup, Texts } from '@core/models/community';
import { CommunityService } from '@core/services/community.service';
import { environment } from '@env/environment';
import { CoverCard } from '@shared/ui/cover-card';
import { Icon } from '@shared/ui/icon';
import { LocalPipe, NumPipe, SayPipe, WhenPipe } from '@shared/ui/pipes';
import { ReasonDialog } from '@shared/ui/reason-dialog';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { Toasts } from '@shared/ui/toast';
import { errorKey, fieldErrors } from '@shared/utils/errors';
import { numberOrNull } from '@shared/utils/format';
import { Message } from '@shared/utils/message';
import { valueOf } from '@shared/utils/resource';
import { groupStateClasses } from '@shared/utils/status-styles';

const LANGS = [
  { code: 'fr', dir: 'ltr' },
  { code: 'en', dir: 'ltr' },
  { code: 'ar', dir: 'rtl' },
] as const;

interface Draft {
  slug: string;
  name: Texts;
  description: Texts;
  position: string;
}

function draftOf(g: InterestGroup | null): Draft {
  const none = { fr: '', en: '', ar: '' };
  return { slug: '', name: { ...(g?.name ?? none) }, description: { ...(g?.description ?? none) }, position: g ? String(g.position) : '' };
}

const trimmed = (t: Texts): Texts => ({ fr: t.fr.trim(), en: t.en.trim(), ar: t.ar.trim() });

/**
 * One interest group to create or change, in the three languages of the site. Its address is given
 * once; its cover is sent apart, once it exists; it is archived, never deleted.
 */
@Component({
  selector: 'app-group-page',
  imports: [FormsModule, RouterLink, TranslatePipe, CoverCard, Icon, LocalPipe, NumPipe, ReasonDialog, SayPipe, StateView, StatusBadge, WhenPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a routerLink="/groups" class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><app-icon name="arrowLeft" [size]="16" /> {{ 'GROUPS.TITLE' | translate }}</a>
    @if (creating() || group()) {
      <div class="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0">
          <h1 class="page-title break-words">{{ group() ? (group()!.name | local) : ('GROUPS.NEW' | translate) }}</h1>
          @if (group(); as g) {
            <div class="mt-2"><app-badge [tone]="classes(!!g.archivedAt)">{{ (g.archivedAt ? 'GROUP.ARCHIVED' : 'GROUP.ON_SITE') | translate }}</app-badge></div>
          }
        </div>
        @if (group() && canEdit) {
          @if (group()!.archivedAt) {
            <button type="button" class="btn-secondary" [disabled]="moving()" (click)="move('restore')">{{ 'GROUP.RESTORE' | translate }}</button>
          } @else {
            <button type="button" class="btn-danger" (click)="archiving.set(true)">{{ 'GROUP.ARCHIVE' | translate }}</button>
          }
        }
      </div>
      @if (group()?.archivedAt; as at) {
        <p class="mt-4 rounded-lg bg-muted px-4 py-3 text-sm text-muted-foreground">{{ 'GROUP.ARCHIVED_TEXT' | translate: { at: (at | when) } }}</p>
      }

      <div class="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <form class="min-w-0 space-y-6 lg:col-span-2" (ngSubmit)="save()">
          <fieldset class="space-y-6" [disabled]="!canEdit">
            @for (l of langs; track l.code) {
              <section class="card space-y-4">
                <h2 class="section-title">{{ 'GROUP.IN_' + l.code.toUpperCase() | translate }}</h2>
                <div>
                  <label class="label" [for]="'name-' + l.code">{{ 'GROUP.NAME' | translate }}</label>
                  <input [id]="'name-' + l.code" [name]="'name-' + l.code" class="input" maxlength="60" [lang]="l.code" [dir]="l.dir" [(ngModel)]="d().name[l.code]" />
                  @if (err('name.' + l.code); as e) { <p class="field-error">{{ e | say }}</p> }
                </div>
                <div>
                  <label class="label" [for]="'description-' + l.code">{{ 'GROUP.DESCRIPTION' | translate }}</label>
                  <textarea [id]="'description-' + l.code" [name]="'description-' + l.code" class="input min-h-24" maxlength="400" [lang]="l.code" [dir]="l.dir" [(ngModel)]="d().description[l.code]"></textarea>
                  @if (err('description.' + l.code); as e) { <p class="field-error">{{ e | say }}</p> }
                </div>
              </section>
            }
            <section class="card space-y-4">
              <h2 class="section-title">{{ 'GROUP.PLACE' | translate }}</h2>
              <div>
                @if (group(); as g) {
                  <p class="label">{{ 'GROUP.SLUG' | translate }}</p>
                  <p class="font-mono text-sm wrap-anywhere">/community/groups/{{ g.slug }}</p>
                  <p class="hint">{{ 'GROUP.SLUG_FIXED' | translate }}</p>
                } @else {
                  <label class="label" for="slug">{{ 'GROUP.SLUG' | translate }}</label>
                  <input id="slug" name="slug" class="input font-mono" maxlength="60" autocapitalize="none" autocomplete="off" spellcheck="false" aria-describedby="slug-hint" [(ngModel)]="d().slug" />
                  <p id="slug-hint" class="hint">{{ 'GROUP.SLUG_HINT' | translate }}</p>
                  @if (err('slug'); as e) { <p class="field-error">{{ e | say }}</p> }
                  @if (taken(); as t) {
                    <p class="field-error">
                      {{ (t.archivedAt ? 'GROUP.TAKEN_ARCHIVED' : 'GROUP.TAKEN') | translate: { name: (t.name | local) } }}
                      <a class="font-semibold underline" [routerLink]="['/groups', t.id]">{{ 'GROUP.TAKEN_OPEN' | translate }}</a>
                    </p>
                  }
                }
              </div>
              <div>
                <label class="label" for="position">{{ 'GROUP.POSITION' | translate }}</label>
                <input id="position" name="position" class="input w-32" inputmode="numeric" aria-describedby="position-hint" [(ngModel)]="d().position" />
                <p id="position-hint" class="hint">{{ 'GROUP.POSITION_HINT' | translate }}</p>
                @if (err('position'); as e) { <p class="field-error">{{ e | say }}</p> }
              </div>
            </section>
          </fieldset>
          @if (canEdit) {
            <div class="flex justify-end gap-2">
              <a class="btn-ghost" routerLink="/groups">{{ 'COMMON.CANCEL' | translate }}</a>
              <button type="submit" class="btn-primary" [disabled]="saving()">{{ (saving() ? 'COMMON.SAVING' : creating() ? 'GROUP.CREATE' : 'COMMON.SAVE') | translate }}</button>
            </div>
          }
        </form>

        <div class="space-y-6">
          @if (group(); as g) {
            <app-cover-card [cover]="g.cover" [canEdit]="canEdit" [send]="sendCover" [erase]="eraseCover" removeText="GROUP.COVER_REMOVE_TEXT" (changed)="group.set($event)" />
            <section class="card">
              <h2 class="section-title">{{ 'POST.DETAILS' | translate }}</h2>
              <dl class="mt-3 space-y-2 text-sm">
                <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'GROUPS.COL_MEMBERS' | translate }}</dt><dd class="tabular-nums">{{ g.memberCount | num }}</dd></div>
                <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'GROUPS.COL_POSTS' | translate }}</dt><dd class="tabular-nums">{{ g.postCount | num }}</dd></div>
                <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'LISTING.CREATED' | translate }}</dt><dd class="text-end">{{ g.createdAt | when }}</dd></div>
                <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'LISTING.UPDATED' | translate }}</dt><dd class="text-end">{{ g.updatedAt | when }}</dd></div>
              </dl>
              <a class="mt-3 block text-sm font-semibold text-primary hover:underline" routerLink="/posts" [queryParams]="{ groupId: g.id }">{{ 'GROUP.SEE_POSTS' | translate }}</a>
              @if (!g.archivedAt) {
                <a class="mt-1 block text-sm font-semibold text-primary hover:underline" [href]="siteUrl + '/community/groups/' + g.slug" target="_blank" rel="noopener">{{ 'POST.SEE_ON_SITE' | translate }} <app-icon name="external" [size]="14" /></a>
              }
            </section>
          } @else {
            <section class="card">
              <h2 class="section-title">{{ 'GROUP.COVER' | translate }}</h2>
              <p class="mt-2 text-sm text-muted-foreground">{{ 'GROUP.COVER_AFTER' | translate }}</p>
            </section>
          }
        </div>
      </div>

      @if (archiving()) {
        <app-reason-dialog title="GROUP.ARCHIVE_TITLE" text="GROUP.ARCHIVE_TEXT" action="GROUP.ARCHIVE" [danger]="true" [busy]="moving()" (confirm)="move('archive')" (cancel)="archiving.set(false)" />
      }
    } @else if (missing()) {
      <div class="mt-4"><app-state kind="empty" message="GROUP.NOT_FOUND" /></div>
    } @else if (res.error()) {
      <div class="mt-4"><app-state kind="error" [message]="error()" (retry)="res.reload()" /></div>
    } @else {
      <app-state kind="loading" />
    }
  `,
})
export class GroupPage {
  private readonly access = inject(Access);
  private readonly community = inject(CommunityService);
  private readonly router = inject(Router);
  private readonly toasts = inject(Toasts);

  /** None for a new one. */
  readonly id = input<string>();

  protected readonly canEdit = this.access.can('COMMUNITY_GROUPS_EDIT');
  protected readonly creating = computed(() => !this.id());
  protected readonly res = rxResource({ params: () => this.id() ?? null, stream: ({ params }) => (params ? this.community.group(params) : of(null)) });
  protected readonly group = linkedSignal<InterestGroup | null>(() => valueOf(this.res) ?? null);
  /** Follows what was read, not `group`: a new cover must not undo what is being typed. */
  protected readonly d = linkedSignal<Draft>(() => draftOf(valueOf(this.res) ?? null));
  protected readonly missing = computed(() => {
    const e = this.res.error();
    return !!e && ApiError.from(e).status === 404;
  });
  protected readonly error = computed(() => (this.res.error() ? errorKey(this.res.error()) : ''));

  protected readonly errors = signal<Record<string, Message>>({});
  /** The group that already has this address. */
  protected readonly taken = signal<InterestGroup | null>(null);
  protected readonly saving = signal(false);
  protected readonly moving = signal(false);
  protected readonly archiving = signal(false);
  protected readonly langs = LANGS;
  protected readonly siteUrl = environment.siteUrl;
  protected readonly classes = groupStateClasses;

  protected readonly sendCover = (file: File) => this.community.setGroupCover(this.id()!, file);
  protected readonly eraseCover = () => this.community.removeGroupCover(this.id()!);

  protected err(field: string): Message {
    return this.errors()[field] ?? '';
  }

  protected save(): void {
    if (this.saving()) return;
    const d = this.d();
    const position = numberOrNull(d.position.trim());
    this.taken.set(null);
    this.errors.set({});
    if (d.position.trim() && !Number.isInteger(position)) {
      this.errors.set({ position: 'GROUP.POSITION_WRONG' });
      return;
    }
    // An empty field goes as it is: the API answers for every field at once.
    const body = { name: trimmed(d.name), description: trimmed(d.description), position } as GroupChange;
    const slug = d.slug.trim();
    const id = this.id();
    this.saving.set(true);
    (id ? this.community.updateGroup(id, body) : this.community.createGroup({ slug, ...body })).subscribe({
      next: (saved) => {
        this.saving.set(false);
        if (id) {
          this.toasts.success('COMMON.SAVED');
          this.group.set(saved);
          this.d.set(draftOf(saved));
        } else {
          this.toasts.success('GROUP.CREATED');
          void this.router.navigate(['/groups', saved.id], { replaceUrl: true });
        }
      },
      error: (e: unknown) => {
        this.saving.set(false);
        if (ApiError.from(e).code === 'GROUP_EXISTS') this.findTaken(slug);
        else if (!this.gone(e)) {
          this.errors.set(fieldErrors(e));
          this.toasts.error(errorKey(e));
        }
      },
    });
  }

  protected move(to: 'archive' | 'restore'): void {
    const id = this.id();
    if (!id || this.moving()) return;
    this.moving.set(true);
    (to === 'archive' ? this.community.archiveGroup(id) : this.community.restoreGroup(id)).subscribe({
      next: (g) => {
        this.moving.set(false);
        this.archiving.set(false);
        this.group.set(g);
        this.toasts.success(to === 'archive' ? 'GROUP.ARCHIVED_OK' : 'GROUP.RESTORED_OK');
      },
      error: (e: unknown) => {
        this.moving.set(false);
        this.archiving.set(false);
        if (!this.gone(e)) this.toasts.error(errorKey(e));
      },
    });
  }

  /** The group with this address may be an archived one, to restore instead: a link opens it. */
  private findTaken(slug: string): void {
    this.errors.set({ slug: 'GROUP.EXISTS' });
    this.community.groups().subscribe({
      next: (all) => {
        const one = all.find((g) => g.slug === slug);
        if (!one) return;
        this.errors.set({});
        this.taken.set(one);
      },
      error: () => undefined,
    });
  }

  private gone(e: unknown): boolean {
    if (ApiError.from(e).code !== 'NOT_FOUND') return false;
    this.toasts.error('GROUP.NOT_FOUND');
    void this.router.navigate(['/groups']);
    return true;
  }
}
