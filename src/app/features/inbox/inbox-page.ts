import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, computed, effect, inject, input, linkedSignal, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Session } from '@core/auth/session';
import { INBOX_VIEWS, InboxView, SupportConversation } from '@core/models/admin';
import { InboxService } from '@core/services/inbox.service';
import { ChatView } from '@shared/ui/chat-view';
import { Icon } from '@shared/ui/icon';
import { Pager } from '@shared/ui/pager';
import { WhenPipe } from '@shared/ui/pipes';
import { StateView } from '@shared/ui/state';
import { Toasts } from '@shared/ui/toast';
import { ChatThread } from '@shared/utils/chat-thread';
import { errorKey } from '@shared/utils/errors';
import { PagedList } from '@shared/utils/paged-list';

const POLL_MS = 15_000;
const REFUSALS: Record<string, string> = {
  SUPPORT_CONVERSATION_TAKEN: 'INBOX.ERROR_TAKEN',
  SUPPORT_CONVERSATION_CLOSED: 'INBOX.IS_CLOSED',
  ACCOUNT_CLOSED: 'INBOX.ACCOUNT_CLOSED',
};

/**
 * The support inbox (SUPPORT only): the queue nobody has taken, my conversations, the closed ones.
 * Answering takes a conversation from the queue. Requests notify nobody, so the page asks again
 * every 15 seconds while it is visible.
 */
@Component({
  selector: 'app-inbox-page',
  imports: [TranslatePipe, ChatView, Icon, Pager, WhenPipe, StateView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="page-title">{{ 'INBOX.TITLE' | translate }}</h1>
    <p class="mt-1 text-sm text-muted-foreground">{{ 'INBOX.SUBTITLE' | translate }}</p>

    <div class="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-[22rem_minmax(0,1fr)]">
      <section class="flex min-h-0 flex-col" [class.max-lg:hidden]="!!selectedId()">
        <div class="flex gap-1 border-b border-border">
          @for (v of views; track v) {
            <button type="button" class="tab" [class.tab-active]="view() === v" (click)="setView(v)">
              {{ 'INBOX.VIEW_' + v | translate }}
              @if (v === 'QUEUE' && inbox.waiting()) { <span class="ms-1 rounded-full bg-primary px-1.5 text-[11px] font-bold text-white">{{ inbox.waiting() }}</span> }
            </button>
          }
        </div>
        <div class="mt-3">
          @if (list.loading() && !list.items().length) {
            <app-state kind="loading" />
          } @else if (list.error()) {
            <app-state kind="error" [message]="list.error()" (retry)="list.reload()" />
          } @else if (!list.items().length) {
            <app-state kind="empty" [message]="'INBOX.EMPTY_' + view()" />
          } @else {
            <ul class="space-y-2">
              @for (c of list.items(); track c.id) {
                <li>
                  <button
                    type="button"
                    class="card w-full p-3 text-start hover:border-primary"
                    [class.border-primary]="c.id === selectedId()"
                    (click)="select(c.id)"
                  >
                    <span class="flex items-center justify-between gap-2">
                      <span class="truncate font-semibold">{{ c.requester.name || c.requester.email }}</span>
                      @if (c.unread) { <span class="rounded-full bg-primary px-1.5 text-[11px] font-bold leading-5 text-white">{{ c.unread }}</span> }
                    </span>
                    <span class="block text-xs text-muted-foreground">{{ 'ROLES.' + c.requester.role | translate }} · {{ c.lastMessageAt | when }}</span>
                    <span class="mt-1 block truncate text-sm text-muted-foreground">
                      @if (c.lastMessageFromSupport) { {{ 'INBOX.YOU_SUPPORT' | translate }} }
                      {{ c.lastMessagePreview }}
                    </span>
                    @if (c.agent && view() !== 'MINE') {
                      <span class="mt-1 block text-xs text-muted-foreground">{{ 'INBOX.TAKEN_BY' | translate: { name: c.agent.name } }}</span>
                    }
                  </button>
                </li>
              }
            </ul>
            <app-pager [meta]="list.meta()" (go)="list.load($event)" />
          }
        </div>
      </section>

      <section class="card flex h-[calc(100vh-14rem)] min-h-96 flex-col p-0" [class.max-lg:hidden]="!selectedId()">
        @if (current(); as c) {
          <header class="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3">
            <button type="button" class="rounded-lg p-1 hover:bg-muted lg:hidden" (click)="select(null)" [attr.aria-label]="'COMMON.BACK' | translate"><app-icon name="arrowLeft" /></button>
            <div class="min-w-0 grow basis-40">
              <p class="truncate font-semibold">{{ c.requester.name || ('COMMON.CLOSED_ACCOUNT' | translate) }}</p>
              <p class="truncate text-xs text-muted-foreground">{{ 'ROLES.' + c.requester.role | translate }} · {{ c.requester.email }}</p>
            </div>
            <span class="text-xs text-muted-foreground">
              @if (!c.open) { {{ 'INBOX.CLOSED_AT' | translate: { at: (c.closedAt | when) } }} }
              @else if (!c.agent) { {{ 'INBOX.UNTAKEN' | translate }} }
              @else if (mine()) { {{ 'INBOX.YOURS' | translate }} }
              @else { {{ 'INBOX.TAKEN_BY' | translate: { name: c.agent.name } }} }
            </span>
            @if (c.open && (!c.agent || mine())) {
              <button type="button" class="btn-secondary" [disabled]="closing()" (click)="close()">{{ 'INBOX.CLOSE' | translate }}</button>
            }
          </header>
          <app-chat-view [thread]="thread" [closed]="closedText()" empty="INBOX.NO_MESSAGES" />
        } @else if (selectedId()) {
          <app-state kind="loading" />
        } @else {
          <div class="flex flex-1 items-center justify-center p-6 text-sm text-muted-foreground">{{ 'INBOX.PICK' | translate }}</div>
        }
      </section>
    </div>
  `,
})
export class InboxPage implements OnInit, OnDestroy {
  protected readonly inbox = inject(InboxService);
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly toasts = inject(Toasts);

  /** `?view=` and `?conversation=`. */
  readonly tab = input<string>(undefined, { alias: 'view' });
  readonly conversation = input<string>();

  protected readonly views = INBOX_VIEWS;
  protected readonly view = linkedSignal<InboxView>(() => ((INBOX_VIEWS as readonly string[]).includes(this.tab() ?? '') ? (this.tab() as InboxView) : 'QUEUE'));
  protected readonly selectedId = linkedSignal(() => this.conversation() ?? null);
  protected readonly current = signal<SupportConversation | null>(null);
  protected readonly closing = signal(false);
  protected readonly list = new PagedList<SupportConversation>((q) => this.inbox.list(this.view(), q), () => ({}));
  protected readonly thread = new ChatThread(
    (id, q) => this.inbox.messages(id, q),
    (id, body) => this.inbox.send(id, body),
  );
  protected readonly mine = computed(() => this.current()?.agent?.userId === this.session.user()?.id);
  protected readonly closedText = computed(() => {
    const c = this.current();
    if (!c) return '';
    if (!c.open) return 'INBOX.IS_CLOSED';
    if (c.agent && !this.mine()) return 'INBOX.IS_TAKEN';
    if (!c.requester.name || this.thread.refused() === 'ACCOUNT_CLOSED') return 'INBOX.ACCOUNT_CLOSED';
    return '';
  });
  private timer: ReturnType<typeof setInterval> | null = null;
  private sentCount = 0;

  constructor() {
    effect(() => {
      const id = this.selectedId();
      untracked(() => this.open(id));
    });
    // The first answer takes the conversation: show it as mine and move it out of the queue.
    effect(() => {
      const mineSent = this.thread.messages().filter((m) => m.mine).length;
      untracked(() => {
        if (mineSent > this.sentCount && this.current() && !this.current()!.agent) this.refreshCurrent();
        this.sentCount = mineSent;
      });
    });
  }

  private readonly watchRefusals = effect(() => {
    const code = this.thread.refused();
    if (!code) return;
    untracked(() => {
      this.toasts.error(REFUSALS[code]);
      this.refreshCurrent();
    });
  });

  ngOnInit(): void {
    this.list.load();
    this.timer = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      this.list.reload();
      this.thread.poll();
      this.inbox.refresh();
    }, POLL_MS);
  }

  ngOnDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  protected setView(view: InboxView): void {
    this.view.set(view);
    this.navigate();
    this.list.load();
  }

  protected select(id: string | null): void {
    this.selectedId.set(id);
    this.navigate();
  }

  private navigate(): void {
    void this.router.navigate([], { queryParams: { view: this.view(), conversation: this.selectedId() }, replaceUrl: true });
  }

  private open(id: string | null): void {
    this.current.set(null);
    this.sentCount = 0;
    if (!id) {
      this.thread.close();
      return;
    }
    this.thread.open(id);
    this.refreshCurrent();
  }

  private refreshCurrent(): void {
    const id = this.selectedId();
    if (!id) return;
    this.inbox.conversation(id).subscribe({
      next: (c) => {
        if (c.id !== this.selectedId()) return;
        this.current.set(c);
        this.list.replace(c, (a, b) => a.id === b.id);
        this.inbox.refresh();
      },
      error: (e: unknown) => {
        this.toasts.error(errorKey(e, { NOT_FOUND: 'INBOX.NOT_FOUND' }));
        // Nothing to show: back to the list rather than a page that loads for ever.
        if (id === this.selectedId() && !this.current()) this.select(null);
      },
    });
  }

  protected close(): void {
    const c = this.current();
    if (!c || this.closing()) return;
    this.closing.set(true);
    this.inbox.close(c.id).subscribe({
      next: (closed) => {
        this.closing.set(false);
        this.current.set(closed);
        this.toasts.success('INBOX.CLOSED');
        this.list.reload();
        this.inbox.refresh();
      },
      error: (e: unknown) => {
        this.closing.set(false);
        this.toasts.error(errorKey(e, REFUSALS));
        this.refreshCurrent();
      },
    });
  }
}
