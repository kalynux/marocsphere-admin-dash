import { Injectable, Inject, PLATFORM_ID } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { isPlatformBrowser } from '@angular/common';

@Injectable({
  providedIn: 'root'
})
/** The interface language (fr, en, ar), kept in this browser; Arabic switches the page to RTL. */
export class LanguageService {
  private readonly LANG_KEY = 'selected_language';
  private readonly DEFAULT_LANG = 'fr';
  private currentLang: string = this.DEFAULT_LANG;

  constructor(
    private translate: TranslateService,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {
    this.initLanguage();
  }

  private initLanguage(): void {
    if (isPlatformBrowser(this.platformId)) {
      const savedLang = localStorage.getItem(this.LANG_KEY);
      this.currentLang = savedLang && (LanguageService.LANGUAGES as readonly string[]).includes(savedLang) ? savedLang : this.DEFAULT_LANG;
      this.translate.setFallbackLang(this.DEFAULT_LANG);
      this.setLanguage(this.currentLang);
    } else {
      this.translate.setFallbackLang(this.DEFAULT_LANG);
      this.translate.use(this.DEFAULT_LANG);
    }
  }

  public setLanguage(lang: string): void {
    this.currentLang = lang;
    this.translate.use(lang);
    if (isPlatformBrowser(this.platformId)) {
      localStorage.setItem(this.LANG_KEY, lang);
      this.updateDocumentDirection(lang);
    }
  }

  /** The languages the interface is translated into. */
  static readonly LANGUAGES = ['fr', 'en'] as const;

  public getCurrentLanguage(): string {
    return this.currentLang;
  }

  private updateDocumentDirection(lang: string): void {
    if (isPlatformBrowser(this.platformId)) {
      const htmlElement = document.documentElement;
      if (lang === 'ar') {
        htmlElement.dir = 'rtl';
        htmlElement.lang = 'ar';
      } else {
        htmlElement.dir = 'ltr';
        htmlElement.lang = lang;
      }
    }
  }
}
