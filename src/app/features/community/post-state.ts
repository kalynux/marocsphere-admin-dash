import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { StaffPost } from '@core/models/community';
import { StatusBadge } from '@shared/ui/status-badge';
import { postStateClasses } from '@shared/utils/status-styles';

/**
 * Whether visitors see a post. One its reports hid waits for somebody to look at it: it never
 * looks like one a colleague hid.
 */
@Component({
  selector: 'app-post-state',
  imports: [TranslatePipe, StatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-block' },
  template: `<app-badge [tone]="classes(state())">{{ 'POST_STATE.' + state() | translate }}</app-badge>`,
})
export class PostState {
  readonly post = input.required<StaffPost>();
  protected readonly state = computed(() => {
    const p = this.post();
    if (p.hiddenAt) return p.hiddenAutomatically ? 'HIDDEN_BY_REPORTS' : 'HIDDEN';
    return p.author.enabled ? 'ON_SITE' : 'AUTHOR_OFF';
  });
  protected readonly classes = postStateClasses;
}
