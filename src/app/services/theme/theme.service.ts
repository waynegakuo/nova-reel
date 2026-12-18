import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';

export type AppTheme = 'dark' | 'light';

const THEME_STORAGE_KEY = 'nova-reel-theme';

@Injectable({
  providedIn: 'root'
})
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly platformId = inject(PLATFORM_ID);

  private readonly _theme = signal<AppTheme>('dark');

  readonly theme = this._theme.asReadonly();
  readonly isDark = computed(() => this._theme() === 'dark');

  constructor() {
    this.initTheme();
  }

  private initTheme(): void {
    if (!isPlatformBrowser(this.platformId)) {
      this.applyTheme('dark');
      return;
    }

    const stored = this.readStoredTheme();
    const initial: AppTheme = stored ?? 'dark';
    this._theme.set(initial);
    this.applyTheme(initial);
  }

  toggleTheme(): void {
    this.setTheme(this._theme() === 'dark' ? 'light' : 'dark');
  }

  setTheme(theme: AppTheme): void {
    this._theme.set(theme);
    this.applyTheme(theme);

    if (isPlatformBrowser(this.platformId)) {
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, theme);
      } catch {
        // Ignore storage errors in private/restricted contexts
      }
    }
  }

  private readStoredTheme(): AppTheme | null {
    try {
      const value = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (value === 'dark' || value === 'light') {
        return value;
      }
    } catch {
      // Ignore storage errors
    }
    return null;
  }

  private applyTheme(theme: AppTheme): void {
    const root = this.document.documentElement;
    if (!root) return;
    root.setAttribute('data-theme', theme);
    const metaTheme = this.document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#0F0F10' : '#FFFFFF');
    }
  }
}
