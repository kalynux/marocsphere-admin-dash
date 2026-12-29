import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiError } from '@core/api/api-error';
import { Access } from '@core/auth/access';
import { TEAM_VIEW } from '@core/auth/nav';
import { PostTag, StaffPost } from '@core/models/community';
import { CommunityService } from '@core/services/community.service';
import { environment } from '@env/environment';
import { Gallery } from '@shared/ui/gallery';
import { Icon } from '@shared/ui/icon';
import { LocalPipe, NumPipe, WhenPipe } from '@shared/ui/pipes';
import { ReasonDialog } from '@shared/ui/reason-dialog';
import { StateView } from '@shared/ui/state';
import { Toasts } from '@shared/ui/toast';
import { errorKey, fieldErrors } from '@shared/utils/errors';
import { Message } from '@shared/utils/message';
import { valueOf } from '@shared/utils/resource';
import { PostState } from './post-state';

/**
 * One post of a traveller. Staff hide it with a reason its author reads, change that reason, or
 * show it again. One its reports hid waits here for somebody to do one or the other.
 */
@Component({
  selector: 'app-post-page',
  imports: [RouterLink, TranslatePipe, Gallery, Icon, LocalPipe, NumPipe, PostState, ReasonDialog, StateView, WhenPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a routerLink="/posts" class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><app-icon name="arrowLeft" [size]="16" /> {{ 'POSTS.TITLE' | translate }}</a>
    @if (post(); as p) {
      <div class="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0">
          <h1 class="page-title break-words">{{ p.author.name ? ('POST.TITLE' | translate: { name: p.author.name }) : ('POST.TITLE_CLOSED' | translate) }}</h1>
          <div class="mt-2 flex flex-wrap items-center gap-2">
            <app-post-state [post]="p" />
            <span class="text-sm text-muted-foreground">{{ p.publishedAt | when }}</span>
          </div>
        </div>
        @if (access.can('COMMUNITY_MODERATE')) {
          <div class="flex flex-wrap gap-2">
            @if (p.hiddenAt) {
              <button type="button" class="btn-ghost" (click)="ask()">{{ words().action | translate }}</button>
              <button type="button" class="btn-secondary" [disabled]="busy()" (click)="unhide()">{{ 'LISTING.UNHIDE' | translate }}</button>
            } @else {
              <button type="button" class="btn-danger" (click)="ask()">{{ words().action | translate }}</button>
            }
          </div>
        }
      </div>

      @if (p.hiddenAutomatically) {
        <div class="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p class="font-semibold">{{ 'POST.HIDDEN_BY_REPORTS' | translate: { at: (p.hiddenAt | when) } }}</p>
          <p class="mt-1">{{ 'POST.HIDDEN_BY_REPORTS_TEXT' | translate }}</p>
          @if (access.can('REPORTS_VIEW')) {
            <a class="mt-1 inline-block font-semibold hover:underline" routerLink="/reports" [queryParams]="{ itemType: 'POST', ownerUserId: p.author.userId }">{{ 'POST.SEE_REPORTS' | translate }}</a>
          }
        </div>
      } @else if (p.hiddenAt) {
        <div class="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-900">
          <p class="font-semibold">{{ 'LISTING.HIDDEN_SINCE' | translate: { at: (p.hiddenAt | when) } }}</p>
          <p class="mt-1 whitespace-pre-line break-words" dir="auto">{{ p.hiddenReason }}</p>
          @if (p.hiddenBy && access.canAny(...teamView)) {
            <a class="mt-1 inline-block font-semibold hover:underline" [routerLink]="['/team', p.hiddenBy]">{{ 'LISTING.HIDDEN_BY' | translate }}</a>
          }
        </div>
      }
      @if (!p.author.enabled) { <p class="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">{{ 'POST.AUTHOR_OFF' | translate }}</p> }

      <div class="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div class="min-w-0 space-y-6 lg:col-span-2">
          <section class="card">
            <h2 class="section-title">{{ 'POST.TEXT' | translate }}</h2>
            @if (p.text) {
              <p class="mt-2 whitespace-pre-line text-sm wrap-anywhere" dir="auto">{{ p.text }}</p>
            } @else {
              <p class="mt-2 text-sm text-muted-foreground">{{ 'POST.NO_TEXT' | translate }}</p>
            }
          </section>
          @if (p.images.length) { <app-gallery [images]="p.images" [name]="'POST.PHOTO_ALT' | translate" /> }
          @if (p.tags.length) {
            <section class="card">
              <h2 class="section-title">{{ 'POST.TAGS' | translate }}</h2>
              <ul class="mt-2 divide-y divide-border text-sm">
                @for (t of p.tags; track t.type + t.id) {
                  <li class="py-2">
                    <span class="block text-xs text-muted-foreground">{{ 'POST_TAG.' + t.type | translate }}</span>
                    @if (tagLink(t); as link) {
                      <a class="font-semibold text-primary hover:underline wrap-anywhere" [routerLink]="link">{{ t.title }}</a>
                    } @else if (t.shareToken) {
                      <a class="font-semibold text-primary hover:underline wrap-anywhere" [href]="siteUrl + '/trips/' + t.shareToken" target="_blank" rel="noopener">{{ t.title }} <app-icon name="external" [size]="14" /></a>
                    } @else {
                      <span class="font-semibold wrap-anywhere">{{ t.title }}</span>
                    }
                  </li>
                }
              </ul>
            </section>
          }
        </div>

        <div class="space-y-6">
          <section class="card">
            <h2 class="section-title">{{ 'POSTS.COL_AUTHOR' | translate }}</h2>
            <p class="mt-2 font-medium">{{ p.author.name || ('COMMON.CLOSED_ACCOUNT' | translate) }}</p>
            @if (p.author.email) { <p class="text-sm break-words text-muted-foreground">{{ p.author.email }}</p> }
            @if (p.author.clientId && access.can('ACCOUNTS_VIEW')) {
              <a class="mt-2 block text-sm font-semibold text-primary hover:underline" [routerLink]="['/accounts', 'clients', p.author.clientId]">{{ 'COMMON.OPEN_ACCOUNT' | translate }}</a>
            }
            <a class="mt-1 block text-sm font-semibold text-primary hover:underline" routerLink="/posts" [queryParams]="{ authorUserId: p.author.userId }">{{ 'POST.ALL_BY_AUTHOR' | translate }}</a>
          </section>
          <section class="card">
            <h2 class="section-title">{{ 'POST.DETAILS' | translate }}</h2>
            <dl class="mt-3 space-y-2 text-sm">
              <div class="flex justify-between gap-3">
                <dt class="text-muted-foreground">{{ 'POSTS.COL_GROUP' | translate }}</dt>
                <dd class="text-end">
                  @if (p.group; as g) {
                    <a class="font-semibold text-primary hover:underline" routerLink="/posts" [queryParams]="{ groupId: g.id }">{{ g.name | local }}</a>
                  } @else {
                    {{ 'POSTS.NO_GROUP' | translate }}
                  }
                </dd>
              </div>
              <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'POSTS.COL_LIKES' | translate }}</dt><dd class="tabular-nums">{{ p.likeCount | num }}</dd></div>
              <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'POST.PUBLISHED' | translate }}</dt><dd class="text-end">{{ p.publishedAt | when }}</dd></div>
              @if (p.checkedAt) { <div class="flex justify-between gap-3"><dt class="text-muted-foreground">{{ 'POST.CHECKED' | translate }}</dt><dd class="text-end">{{ p.checkedAt | when }}</dd></div> }
            </dl>
            @if (p.checkedAt) { <p class="hint">{{ 'POST.CHECKED_HINT' | translate }}</p> }
            @if (p.onSite) {
              <a class="mt-3 inline-block text-sm font-semibold text-primary hover:underline" [href]="siteUrl + '/community/posts/' + p.id" target="_blank" rel="noopener">{{ 'POST.SEE_ON_SITE' | translate }} <app-icon name="external" [size]="14" /></a>
            }
          </section>
        </div>
      </div>

      @if (asking()) {
        <app-reason-dialog
          [title]="words().title"
          [text]="words().text"
          [action]="words().action"
          hint="POST.AUTHOR_READS"
          [needsReason]="true"
          [danger]="!p.hiddenAt"
          [error]="refused()"
          [busy]="busy()"
          (confirm)="hide($event)"
          (cancel)="asking.set(false)"
        />
      }
    } @else if (missing()) {
      <div class="mt-4"><app-state kind="empty" message="POST.NOT_FOUND" /></div>
    } @else if (res.error()) {
      <div class="mt-4"><app-state kind="error" [message]="error()" (retry)="res.reload()" /></div>
    } @else {
      <app-state kind="loading" />
    }
  `,
})
export class PostPage {
  protected readonly access = inject(Access);
  private readonly community = inject(CommunityService);
  private readonly router = inject(Router);
  private readonly toasts = inject(Toasts);

  readonly id = input.required<string>();

  protected readonly res = rxResource({ params: () => this.id(), stream: ({ params }) => this.community.post(params) });
  protected readonly post = linkedSignal<StaffPost | null>(() => valueOf(this.res) ?? null);
  protected readonly missing = computed(() => {
    const e = this.res.error();
    return !!e && ApiError.from(e).status === 404;
  });
  protected readonly error = computed(() => (this.res.error() ? errorKey(this.res.error()) : ''));

  /** The same call hides it, keeps hidden what its reports hid, or changes a colleague's reason. */
  protected readonly words = computed(() => {
    const p = this.post();
    if (!p?.hiddenAt) return { title: 'POST.HIDE_TITLE', text: 'POST.HIDE_TEXT', action: 'LISTING.HIDE', done: 'POST.HIDDEN_OK' };
    return p.hiddenAutomatically
      ? { title: 'POST.KEEP_TITLE', text: 'POST.KEEP_TEXT', action: 'POST.KEEP', done: 'POST.HIDDEN_OK' }
      : { title: 'LISTING.CHANGE_REASON', text: 'LISTING.CHANGE_REASON_TEXT', action: 'LISTING.CHANGE_REASON', done: 'LISTING.REASON_CHANGED' };
  });
  protected readonly asking = signal(false);
  protected readonly busy = signal(false);
  protected readonly refused = signal<Message>('');
  protected readonly teamView = TEAM_VIEW;
  protected readonly siteUrl = environment.siteUrl;

  /** Our page of what the post points at, where the member may open it. A trip only has its page on the site. */
  protected tagLink(tag: PostTag): string[] | null {
    switch (tag.type) {
      case 'LANDMARK':
        return this.access.can('LANDMARKS_VIEW') ? ['/landmarks', tag.id] : null;
      case 'EXPERIENCE':
        return this.access.can('CATALOG_VIEW') ? ['/experiences', tag.id] : null;
      case 'ARTISAN':
        return this.access.can('ACCOUNTS_VIEW') ? ['/accounts', 'artisans', tag.id] : null;
      case 'GUIDE':
        return this.access.can('ACCOUNTS_VIEW') ? ['/accounts', 'guides', tag.id] : null;
      default:
        return null;
    }
  }

  protected ask(): void {
    this.refused.set('');
    this.asking.set(true);
  }

  protected hide(reason: string): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.refused.set('');
    const { done } = this.words();
    this.community.hidePost(this.id(), reason).subscribe({
      next: (p) => this.done(p, done),
      error: (e: unknown) => this.failed(e),
    });
  }

  protected unhide(): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.community.unhidePost(this.id()).subscribe({
      next: (p) => this.done(p, p.onSite ? 'LISTING.SHOWN_OK' : 'LISTING.SHOWN_NOT_VISIBLE'),
      error: (e: unknown) => this.failed(e),
    });
  }

  private done(p: StaffPost, message: string): void {
    this.busy.set(false);
    this.asking.set(false);
    this.post.set(p);
    this.toasts.success(message);
  }

  /** The dialog stays open with what was typed, unless its author deleted the post meanwhile. */
  private failed(e: unknown): void {
    this.busy.set(false);
    if (ApiError.from(e).code === 'NOT_FOUND') {
      this.asking.set(false);
      this.toasts.error('POST.DELETED_MEANWHILE');
      void this.router.navigate(['/posts']);
    } else if (this.asking()) this.refused.set(fieldErrors(e)['reason'] ?? errorKey(e));
    else this.toasts.error(errorKey(e));
  }
}
