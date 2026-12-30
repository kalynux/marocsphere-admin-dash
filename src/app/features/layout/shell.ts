import { ChangeDetectionStrategy, Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Access } from '@core/auth/access';
import { visibleNav } from '@core/auth/nav';
import { Session } from '@core/auth/session';
import { LanguageService } from '@core/i18n/language.service';
import { InboxService } from '@core/services/inbox.service';
import { NotificationsService } from '@core/services/notifications.service';
import { Platform } from '@core/services/platform.service';
import { ReportsService } from '@core/services/reports.service';
import { TodoService } from '@core/services/todo.service';
import { Icon } from '@shared/ui/icon';
import { environment } from '@env/environment';

const LANGUAGES: Record<string, string> = { fr: 'Français', en: 'English' };

/** The frame of every signed-in page: the menu the member's permissions allow, and the top bar. */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, TranslatePipe, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './shell.html',
})
export class Shell implements OnDestroy {
  protected readonly session = inject(Session);
  private readonly inbox = inject(InboxService);
  private readonly reports = inject(ReportsService);
  private readonly todo = inject(TodoService);
  protected readonly notifications = inject(NotificationsService);
  private readonly access = inject(Access);
  private readonly platform = inject(Platform);
  private readonly language = inject(LanguageService);
  private readonly translate = inject(TranslateService);
  private readonly router = inject(Router);

  protected readonly menuOpen = signal(false);
  protected readonly nav = computed(() => visibleNav(this.access.permissions(), this.session.role(), this.platform.disabled()));
  /** What waits for someone, by menu entry. */
  protected readonly waiting = computed<Record<string, number>>(() => ({ ...this.todo.byPath(), '/inbox': this.inbox.waiting(), '/reports': this.reports.waiting() }));
  protected readonly roleLabel = computed(() => 'ROLES.' + (this.session.role() ?? 'ADMIN'));
  protected readonly languages = Object.entries(LANGUAGES);
  protected readonly lang = signal(this.translate.getCurrentLang() || 'fr');
  protected readonly siteUrl = environment.siteUrl;

  constructor() {
    if (this.session.role() === 'SUPPORT') {
      this.inbox.start();
      this.notifications.start();
    }
    if (this.access.can('REPORTS_VIEW')) this.reports.start();
    this.todo.start();
  }

  ngOnDestroy(): void {
    this.todo.stop();
    this.inbox.stop();
    this.reports.stop();
    this.notifications.stop();
  }

  protected setLanguage(lang: string): void {
    this.language.setLanguage(lang);
    this.lang.set(lang);
  }

  protected logout(): void {
    this.session.logout().subscribe({ complete: () => this.leave(), error: () => this.leave() });
  }

  private leave(): void {
    this.inbox.stop();
    this.access.clear();
    this.router.navigate(['/login']);
  }
}
