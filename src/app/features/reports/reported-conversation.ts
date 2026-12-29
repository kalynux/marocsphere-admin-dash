import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { ApiError } from '@core/api/api-error';
import { ReportedMessage } from '@core/models/report';
import { ReportsService } from '@core/services/reports.service';
import { WhenPipe } from '@shared/ui/pipes';
import { errorKey } from '@shared/utils/errors';

const PAGE = 50;

/**
 * The private conversation around a reported message. Each reading is in the audit log, so it is
 * asked only when the member clicks, never again by itself.
 */
@Component({
  selector: 'app-reported-conversation',
  imports: [TranslatePipe, WhenPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <section class="card">
      <h2 class="section-title">{{ 'REPORT.CONVERSATION' | translate }}</h2>
      <p class="hint">{{ 'REPORT.READING_RECORDED' | translate }}</p>
      @if (error()) { <p class="field-error" role="alert">{{ error() | translate }}</p> }
      @if (!messages().length) {
        <button type="button" class="btn-ghost mt-3" [disabled]="busy()" (click)="show()">{{ (busy() ? 'COMMON.LOADING' : 'REPORT.READ_CONVERSATION') | translate }}</button>
      } @else {
        @if (older()) { <button type="button" class="btn-ghost mt-3" [disabled]="busy()" (click)="more('before')">{{ 'CHAT.OLDER' | translate }}</button> }
        <ol class="mt-3 space-y-3">
          @for (m of messages(); track m.id) {
            <li class="rounded-lg px-3 py-2 text-sm" [class]="m.reported ? 'border-2 border-primary bg-red-50' : 'bg-muted'">
              <p class="text-xs font-semibold">
                {{ m.senderName || ('COMMON.CLOSED_ACCOUNT' | translate) }} · {{ 'ROLES.' + m.senderRole | translate }}
                @if (m.reported) { <span class="text-primary">· {{ 'REPORT.REPORTED_MESSAGE' | translate }}</span> }
              </p>
              <p class="mt-1 whitespace-pre-line break-words">{{ m.body }}</p>
              <p class="mt-1 text-xs text-muted-foreground">{{ m.createdAt | when }}</p>
            </li>
          }
        </ol>
        @if (newer()) { <button type="button" class="btn-ghost mt-3" [disabled]="busy()" (click)="more('after')">{{ 'REPORT.NEWER' | translate }}</button> }
      }
    </section>
  `,
})
export class ReportedConversation {
  private readonly service = inject(ReportsService);

  readonly caseId = input.required<string>();
  /** The reported message. */
  readonly messageId = input.required<string>();
  /** The case was decided meanwhile: its conversation is closed to staff. */
  readonly closed = output<void>();

  protected readonly messages = signal<ReportedMessage[]>([]);
  protected readonly older = signal(false);
  protected readonly newer = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  /** The latest messages when the reported one is among them; otherwise the ones around it. */
  protected show(): Promise<void> {
    return this.read(async () => {
      const latest = await this.page({});
      if (latest.some((m) => m.reported)) {
        this.messages.set(latest);
        this.older.set(latest.length === PAGE);
        return;
      }
      const after = await this.page({ after: this.messageId() });
      if (!after.length) return;
      // Up to the first one that came after it: the reported message is the last of these.
      const upTo = await this.page({ before: after[0].id });
      this.messages.set([...upTo, ...after]);
      this.older.set(upTo.length === PAGE);
      this.newer.set(after.length === PAGE);
    });
  }

  protected more(side: 'before' | 'after'): Promise<void> {
    return this.read(async () => {
      const shown = this.messages();
      const found = await this.page({ [side]: (side === 'before' ? shown[0] : shown[shown.length - 1]).id });
      this.messages.set(side === 'before' ? [...found, ...shown] : [...shown, ...found]);
      (side === 'before' ? this.older : this.newer).set(found.length === PAGE);
    });
  }

  private page(cursor: { before?: string; after?: string }): Promise<ReportedMessage[]> {
    return firstValueFrom(this.service.messages(this.caseId(), { ...cursor, limit: PAGE }));
  }

  private async read(work: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await work();
    } catch (e) {
      if (ApiError.from(e).code === 'REPORT_CASE_DECIDED') this.closed.emit();
      else this.error.set(errorKey(e));
    } finally {
      this.busy.set(false);
    }
  }
}
