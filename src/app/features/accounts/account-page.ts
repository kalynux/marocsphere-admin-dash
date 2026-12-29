import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal, signal, untracked } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { of } from 'rxjs';
import { ApiError } from '@core/api/api-error';
import { Access } from '@core/auth/access';
import { Address, ManagedAccount } from '@core/models/account';
import {
  ACCOUNT_KINDS,
  AccountKind,
  AnyProfile,
  ArtisanProfile,
  CERTIFICATIONS,
  CRAFTS,
  ClientProfile,
  DmcProfile,
  GuideProfile,
} from '@core/models/admin';
import { AccountsService } from '@core/services/accounts.service';
import { ContentService } from '@core/services/content.service';
import { AddressFields } from '@shared/ui/address-fields';
import { Icon } from '@shared/ui/icon';
import { DayPipe, MadPipe, SayPipe, WhenPipe } from '@shared/ui/pipes';
import { ReasonDialog } from '@shared/ui/reason-dialog';
import { StateView } from '@shared/ui/state';
import { StatusBadge } from '@shared/ui/status-badge';
import { Toasts } from '@shared/ui/toast';
import { errorKey, fieldErrors } from '@shared/utils/errors';
import { fullName } from '@shared/utils/format';
import { Message } from '@shared/utils/message';
import { valueOf } from '@shared/utils/resource';
import { accountStatusClasses, certificationClasses } from '@shared/utils/status-styles';
import { NotFoundPage } from '../not-found/not-found-page';
import { AccountDraft, accountBody, draftOf } from './account-draft';
import { AccountEmail } from './account-email';
import { PartnerPlace } from './partner-place';

type Dialog = 'suspend' | 'close' | null;

/**
 * One marketplace account: who they are, their profile, what an admin may do with it. Also the
 * form that creates one (`/accounts/<kind>/new`). The fields are read-only without
 * `ACCOUNTS_EDIT` and once the account is closed.
 */
@Component({
  selector: 'app-account-page',
  imports: [FormsModule, RouterLink, TranslatePipe, AccountEmail, AddressFields, Icon, DayPipe, MadPipe, PartnerPlace, WhenPipe, ReasonDialog, StateView, StatusBadge, NotFoundPage, SayPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './account-page.html',
})
export class AccountPage {
  protected readonly access = inject(Access);
  private readonly accounts = inject(AccountsService);
  private readonly content = inject(ContentService);
  private readonly router = inject(Router);
  private readonly toasts = inject(Toasts);

  readonly kind = input.required<AccountKind>();
  /** Absent on `/new`. */
  readonly id = input<string>();

  protected readonly known = computed(() => (ACCOUNT_KINDS as readonly string[]).includes(this.kind()));
  protected readonly creating = computed(() => !this.id());
  protected readonly res = rxResource({
    params: () => (this.known() && this.id() ? { kind: this.kind(), id: this.id()! } : null),
    stream: ({ params }) => (params ? this.accounts.get<AnyProfile>(params.kind, params.id) : of(null)),
  });
  protected readonly profile = linkedSignal<AnyProfile | null>(() => valueOf(this.res) ?? null);
  protected readonly missing = computed(() => {
    const e = this.res.error();
    return !!e && ApiError.from(e).status === 404;
  });

  /** Cooperatives and DMCs to choose from, for artisans and guides. */
  private readonly options = rxResource({
    params: () => (this.kind() === 'artisans' || this.kind() === 'guides' ? this.kind() : null),
    stream: ({ params }) => (params ? this.content.cooperatives({ limit: 100 }) : of(null)),
  });
  protected readonly cooperatives = computed(() => valueOf(this.options)?.items ?? []);
  private readonly dmcList = rxResource({
    params: () => (this.kind() === 'artisans' || this.kind() === 'guides' ? this.kind() : null),
    stream: ({ params }) => (params ? this.accounts.list<DmcProfile>('dmcs', { limit: 100 }) : of(null)),
  });
  protected readonly dmcs = computed(() => valueOf(this.dmcList)?.items ?? []);

  protected draft: AccountDraft = draftOf('clients', null);
  protected readonly errors = signal<Record<string, Message>>({});
  protected readonly saving = signal(false);
  protected readonly busy = signal(false);
  protected readonly dialog = signal<Dialog>(null);
  protected readonly certifications = CERTIFICATIONS;
  protected readonly crafts = CRAFTS;
  protected readonly statusClasses = accountStatusClasses;
  protected readonly certClasses = certificationClasses;

  protected readonly closed = computed(() => this.profile()?.account.status === 'CLOSED');
  protected readonly readOnly = computed(() => !this.access.can('ACCOUNTS_EDIT') || this.closed());
  protected readonly name = computed(() => {
    const p = this.profile();
    return p ? fullName(p.account.firstName, p.account.lastName) : '';
  });
  protected readonly canCertify = computed(() => this.access.can('GUIDES_CERTIFY'));

  constructor() {
    // The form follows the record shown (a new kind, a reload, an answer after saving).
    effect(() => {
      const kind = this.kind();
      const p = this.profile();
      untracked(() => {
        this.draft = draftOf(kind, p);
        this.errors.set({});
      });
    });
  }

  protected err(path: string): Message {
    return this.errors()[path] ?? '';
  }

  protected asClient(): ClientProfile {
    return this.profile() as ClientProfile;
  }
  protected asArtisan(): ArtisanProfile {
    return this.profile() as ArtisanProfile;
  }
  protected asGuide(): GuideProfile {
    return this.profile() as GuideProfile;
  }

  protected hasCooperative(id: string): boolean {
    return this.cooperatives().some((c) => c.id === id);
  }

  protected setPickup(address: Address): void {
    this.draft.artisan.pickupAddress = address;
  }

  protected save(): void {
    if (this.saving() || (this.readOnly() && !this.creating())) return;
    const kind = this.kind();
    // Not one of the list: the API refuses the whole request without naming the field.
    if (kind === 'artisans' && !(CRAFTS as readonly string[]).includes(this.draft.artisan.craftCategory)) {
      this.errors.set({ 'profile.craftCategory': 'ACCOUNT.CRAFT_REQUIRED' });
      this.toasts.error('ERRORS.VALIDATION');
      return;
    }
    const body = accountBody(kind, this.draft, this.creating());
    this.saving.set(true);
    this.errors.set({});
    const request = this.creating() ? this.accounts.create<AnyProfile>(kind, body) : this.accounts.update<AnyProfile>(kind, this.id()!, body);
    request.subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.toasts.success(this.creating() ? 'ACCOUNT.CREATED' : 'COMMON.SAVED');
        if (this.creating()) void this.router.navigate(['/accounts', kind, saved.id], { replaceUrl: true });
        else this.profile.set(saved);
      },
      error: (e: unknown) => {
        this.saving.set(false);
        this.errors.set(fieldErrors(e));
        this.toasts.error(errorKey(e, { GUIDE_NOT_CERTIFIED: 'ACCOUNT.ERROR_NOT_CERTIFIED' }));
        // Changed or closed elsewhere: sending this again would undo what someone else did.
        if (['CONFLICT', 'ACCOUNT_CLOSED'].includes(ApiError.from(e).code)) this.res.reload();
      },
    });
  }

  protected accountChanged(account: ManagedAccount): void {
    this.profile.update((p) => (p ? { ...p, account } : p));
  }

  protected suspend(reason: string): void {
    this.act(this.accounts.suspend<AnyProfile>(this.kind(), this.id()!, reason || null), 'ACCOUNT.SUSPENDED');
  }

  protected reactivate(): void {
    this.act(this.accounts.reactivate<AnyProfile>(this.kind(), this.id()!), 'ACCOUNT.REACTIVATED');
  }

  protected close(): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.accounts.close(this.kind(), this.id()!).subscribe({
      next: () => {
        this.busy.set(false);
        this.dialog.set(null);
        this.toasts.success('ACCOUNT.CLOSED');
        this.res.reload();
      },
      error: (e: unknown) => this.failed(e),
    });
  }

  private act(request: ReturnType<AccountsService['reactivate']>, done: string): void {
    if (this.busy()) return;
    this.busy.set(true);
    request.subscribe({
      next: (p) => {
        this.busy.set(false);
        this.dialog.set(null);
        this.profile.set(p);
        this.toasts.success(done);
      },
      error: (e: unknown) => this.failed(e),
    });
  }

  private failed(e: unknown): void {
    this.busy.set(false);
    this.dialog.set(null);
    this.toasts.error(errorKey(e));
    this.res.reload();
  }
}
