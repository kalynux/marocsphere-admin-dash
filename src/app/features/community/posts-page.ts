import { ChangeDetectionStrategy, Component, computed, effect, inject, input, untracked } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { StaffPost } from '@core/models/community';
import { CommunityService } from '@core/services/community.service';
import { FilterChip } from '@shared/ui/filter-chip';
import { Icon } from '@shared/ui/icon';
import { Pager } from '@shared/ui/pager';
import { Photo } from '@shared/ui/photo';
import { LocalPipe, NumPipe, WhenPipe } from '@shared/ui/pipes';
import { StateView } from '@shared/ui/state';
import { TableRoles } from '@shared/ui/table-roles';
import { PagedList } from '@shared/utils/paged-list';
import { setQuery } from '@shared/utils/query';
import { valueOf } from '@shared/utils/resource';
import { PostState } from './post-state';

/** Every post travellers published, newest first, those nobody sees included. */
@Component({
  selector: 'app-posts-page',
  imports: [FormsModule, RouterLink, TranslatePipe, FilterChip, Icon, LocalPipe, NumPipe, Pager, Photo, PostState, StateView, TableRoles, WhenPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="page-title">{{ 'POSTS.TITLE' | translate }}</h1>
    <p class="mt-1 text-sm text-muted-foreground">{{ 'POSTS.SUBTITLE' | translate }}</p>

    <div class="mt-5 flex flex-wrap items-center gap-2">
      <select id="hidden" class="input w-auto" [ngModel]="hidden() ?? ''" (ngModelChange)="set({ hidden: $event })" [attr.aria-label]="'LISTINGS.MODERATION' | translate">
        <option value="">{{ 'POSTS.HIDDEN_OR_NOT' | translate }}</option>
        <option value="true">{{ 'POSTS.ONLY_HIDDEN' | translate }}</option>
        <option value="false">{{ 'POSTS.NOT_HIDDEN' | translate }}</option>
      </select>
      <select id="group" class="input w-auto max-w-full" [ngModel]="groupId() ?? ''" (ngModelChange)="set({ groupId: $event })" [attr.aria-label]="'POSTS.COL_GROUP' | translate">
        <option value="">{{ 'POSTS.ANY_GROUP' | translate }}</option>
        @for (g of groups(); track g.id) {
          <option [value]="g.id">{{ g.archivedAt ? ('POSTS.ARCHIVED_GROUP' | translate: { name: (g.name | local) }) : (g.name | local) }}</option>
        }
      </select>
      <form class="flex gap-2 sm:ms-auto" (ngSubmit)="set({ q: text.trim() })" role="search">
        <input id="q" name="q" class="input w-56" [placeholder]="'POSTS.SEARCH' | translate" [(ngModel)]="text" [attr.aria-label]="'POSTS.SEARCH' | translate" />
        <button type="submit" class="btn-secondary" [attr.aria-label]="'COMMON.SEARCH' | translate"><app-icon name="search" [size]="18" /></button>
      </form>
    </div>
    @if (authorUserId(); as author) {
      <div class="mt-3"><app-filter-chip label="POSTS.FILTER_AUTHOR" [value]="authorName() || author" (clear)="set({ authorUserId: '' })" /></div>
    }

    <div class="mt-4">
      @if (list.loading()) {
        <app-state kind="loading" />
      } @else if (list.error()) {
        <app-state kind="error" [message]="list.error()" (retry)="list.reload()" />
      } @else if (!list.items().length) {
        <app-state kind="empty" [message]="filtered() ? 'LISTINGS.NO_MATCH' : 'POSTS.NONE'" />
      } @else {
        <div class="table-card">
          <table class="table @max-3xl:table-stack">
            <thead>
              <tr>
                <th class="w-1/2">{{ 'POSTS.COL_POST' | translate }}</th>
                <th>{{ 'POSTS.COL_AUTHOR' | translate }}</th>
                <th>{{ 'POSTS.COL_GROUP' | translate }}</th>
                <th class="text-end">{{ 'POSTS.COL_LIKES' | translate }}</th>
                <th>{{ 'LISTINGS.COL_STATE' | translate }}</th>
              </tr>
            </thead>
            <tbody>
              @for (p of list.items(); track p.id) {
                <tr class="cursor-pointer hover:bg-muted/50" tabindex="-1" [routerLink]="['/posts', p.id]">
                  <td class="cell-title">
                    <div class="flex items-center gap-3">
                      @if (p.images[0]; as photo) {
                        <app-photo class="h-14 w-14 shrink-0 rounded-lg" [url]="photo.url" [photo]="photo.sizes" sizes="56px" />
                      } @else {
                        <span class="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"><app-icon name="chat" /></span>
                      }
                      <div class="min-w-0">
                        <a [routerLink]="['/posts', p.id]" dir="auto" class="line-clamp-2 font-semibold wrap-anywhere hover:text-primary">{{ p.text || ('POSTS.PHOTOS_ONLY' | translate) }}</a>
                        <p class="text-xs text-muted-foreground">{{ p.publishedAt | when }}@if (p.images.length) { · {{ 'POSTS.PHOTO_COUNT' | translate: { count: p.images.length } }} }</p>
                      </div>
                    </div>
                  </td>
                  <td [attr.data-label]="'POSTS.COL_AUTHOR' | translate">{{ p.author.name || ('COMMON.CLOSED_ACCOUNT' | translate) }}</td>
                  <td [attr.data-label]="'POSTS.COL_GROUP' | translate">{{ p.group ? (p.group.name | local) : ('POSTS.NO_GROUP' | translate) }}</td>
                  <td [attr.data-label]="'POSTS.COL_LIKES' | translate" class="text-end tabular-nums">{{ p.likeCount | num }}</td>
                  <td [attr.data-label]="'LISTINGS.COL_STATE' | translate"><app-post-state [post]="p" /></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <app-pager [meta]="list.meta()" (go)="list.load($event)" />
      }
    </div>
  `,
})
export class PostsPage {
  private readonly community = inject(CommunityService);
  private readonly router = inject(Router);

  readonly hidden = input<string>();
  readonly groupId = input<string>();
  readonly authorUserId = input<string>();
  readonly q = input<string>();

  private readonly filters = computed(() => ({ hidden: this.hidden(), groupId: this.groupId(), authorUserId: this.authorUserId(), q: this.q() }));
  protected readonly filtered = computed(() => Object.values(this.filters()).some(Boolean));
  private readonly allGroups = rxResource({ stream: () => this.community.groups() });
  protected readonly groups = computed(() => valueOf(this.allGroups) ?? []);
  protected text = '';
  protected readonly list = new PagedList<StaffPost>(
    (q) => this.community.posts(q),
    () => this.filters(),
  );
  /** Who the list is about, read from one of their posts. */
  protected readonly authorName = computed(() => this.list.items().find((p) => p.author.userId === this.authorUserId())?.author.name);

  constructor() {
    effect(() => {
      this.filters();
      untracked(() => {
        this.text = this.q() ?? '';
        this.list.load();
      });
    });
  }

  protected set(change: Record<string, string>): void {
    setQuery(this.router, change);
  }
}
