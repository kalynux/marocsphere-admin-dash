import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Access } from '@core/auth/access';
import { CommunityService } from '@core/services/community.service';
import { Icon } from '@shared/ui/icon';
import { Photo } from '@shared/ui/photo';
import { LocalPipe, NumPipe } from '@shared/ui/pipes';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { TableRoles } from '@shared/ui/table-roles';
import { errorKey } from '@shared/utils/errors';
import { valueOf } from '@shared/utils/resource';
import { groupStateClasses } from '@shared/utils/status-styles';

/** The interest groups travellers join and post in, in the order of the site, the archived ones last. */
@Component({
  selector: 'app-groups-page',
  imports: [RouterLink, TranslatePipe, Icon, LocalPipe, NumPipe, Photo, StateView, StatusBadge, TableRoles],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 class="page-title">{{ 'GROUPS.TITLE' | translate }}</h1>
        <p class="mt-1 text-sm text-muted-foreground">{{ 'GROUPS.SUBTITLE' | translate }}</p>
      </div>
      @if (access.can('COMMUNITY_GROUPS_EDIT')) {
        <a class="btn-primary" routerLink="/groups/new"><app-icon name="plus" [size]="18" /> {{ 'GROUPS.NEW' | translate }}</a>
      }
    </div>
    <div class="mt-5">
      @if (groups(); as groups) {
        @if (groups.length) {
          <div class="table-card">
            <table class="table @max-2xl:table-stack">
              <thead>
                <tr>
                  <th>{{ 'GROUPS.COL_GROUP' | translate }}</th>
                  <th class="text-end">{{ 'GROUP.POSITION' | translate }}</th>
                  <th class="text-end">{{ 'GROUPS.COL_MEMBERS' | translate }}</th>
                  <th class="text-end">{{ 'GROUPS.COL_POSTS' | translate }}</th>
                  <th>{{ 'LISTINGS.COL_STATE' | translate }}</th>
                </tr>
              </thead>
              <tbody>
                @for (g of groups; track g.id) {
                  <tr class="cursor-pointer hover:bg-muted/50" tabindex="-1" [routerLink]="['/groups', g.id]">
                    <td class="cell-title">
                      <div class="flex items-center gap-3">
                        <app-photo class="h-14 w-14 shrink-0 rounded-lg" [url]="g.cover?.card?.url ?? null" [photo]="g.cover" sizes="56px" />
                        <div class="min-w-0">
                          <a [routerLink]="['/groups', g.id]" class="font-semibold hover:text-primary">{{ g.name | local }}</a>
                          <p class="font-mono text-xs text-muted-foreground wrap-anywhere">{{ g.slug }}</p>
                        </div>
                      </div>
                    </td>
                    <td [attr.data-label]="'GROUP.POSITION' | translate" class="text-end tabular-nums">{{ g.position }}</td>
                    <td [attr.data-label]="'GROUPS.COL_MEMBERS' | translate" class="text-end tabular-nums">{{ g.memberCount | num }}</td>
                    <td [attr.data-label]="'GROUPS.COL_POSTS' | translate" class="text-end tabular-nums">{{ g.postCount | num }}</td>
                    <td class="cell-status"><app-badge [tone]="classes(!!g.archivedAt)">{{ (g.archivedAt ? 'GROUP.ARCHIVED' : 'GROUP.ON_SITE') | translate }}</app-badge></td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else {
          <app-state kind="empty" message="GROUPS.NONE" />
        }
      } @else if (res.error()) {
        <app-state kind="error" [message]="error()" (retry)="res.reload()" />
      } @else {
        <app-state kind="loading" />
      }
    </div>
  `,
})
export class GroupsPage {
  protected readonly access = inject(Access);
  private readonly community = inject(CommunityService);

  protected readonly res = rxResource({ stream: () => this.community.groups() });
  protected readonly groups = computed(() => valueOf(this.res) ?? null);
  protected readonly error = computed(() => (this.res.error() ? errorKey(this.res.error()) : ''));
  protected readonly classes = groupStateClasses;
}
