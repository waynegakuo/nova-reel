import { Component, HostListener, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter } from 'rxjs';
import { UserAuthComponent } from '../user-auth/user-auth.component';
import { IconComponent } from '../icon/icon.component';
import { ThemeService } from '../../../services/theme/theme.service';

interface NavLinkItem {
  label: string;
  route: string;
  tab?: string;
}

@Component({
  selector: 'app-navbar',
  templateUrl: './navbar.component.html',
  styleUrls: ['./navbar.component.scss'],
  imports: [
    UserAuthComponent,
    IconComponent,
    RouterLink
  ],
  standalone: true
})
export class NavbarComponent {
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);
  readonly themeService = inject(ThemeService);

  readonly isScrolled = signal<boolean>(false);
  readonly mobileMenuOpen = signal<boolean>(false);
  readonly currentUrl = signal<string>('/');

  readonly navItems: NavLinkItem[] = [
    { label: 'Discover', route: '/', tab: 'Movies' },
    { label: 'For You', route: '/', tab: 'For You' },
    { label: 'Smart Recs', route: '/', tab: 'Smart Recommendations' },
    { label: 'Guess Movie', route: '/', tab: 'Guess the Movie' },
    { label: 'Watchlist', route: '/watchlist' }
  ];

  // Hero-overlay styling applies on Landing (Discover view) and Media Details before scrolling
  readonly isHeroRoute = computed(() => {
    const url = this.currentUrl();
    if (url.startsWith('/details/')) return true;
    if (url === '/' || url.startsWith('/?')) {
      const tab = this.getActiveTabFromUrl(url);
      return !tab || tab === 'Movies' || tab === 'TV Shows' || tab === 'Favorites';
    }
    return false;
  });

  readonly isOverHero = computed(() => this.isHeroRoute() && !this.isScrolled() && !this.mobileMenuOpen());

  readonly logoSrc = computed(() => {
    if (this.isOverHero() || this.themeService.isDark()) {
      return '/assets/logo/nova_reel_logo_dark.svg';
    }
    return '/assets/logo/nova_reel_logo.svg';
  });

  constructor() {
    this.currentUrl.set(this.router.url || '/');
    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe(event => {
        this.currentUrl.set(event.urlAfterRedirects || event.url);
        this.mobileMenuOpen.set(false);
      });
  }

  @HostListener('window:scroll')
  onWindowScroll(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.isScrolled.set(window.scrollY > 24);
  }

  toggleMobileMenu(): void {
    this.mobileMenuOpen.update(open => !open);
  }

  toggleTheme(): void {
    this.themeService.toggleTheme();
  }

  navigateTo(item: NavLinkItem): void {
    this.mobileMenuOpen.set(false);
    if (item.tab) {
      this.router.navigate(['/'], {
        queryParams: item.tab === 'Movies' ? {} : { tab: item.tab }
      });
    } else {
      this.router.navigate([item.route]);
    }
  }

  isNavActive(item: NavLinkItem): boolean {
    const url = this.currentUrl();
    if (item.route === '/watchlist') {
      return url.startsWith('/watchlist');
    }
    if (url === '/' || url.startsWith('/?')) {
      const activeTab = this.getActiveTabFromUrl(url);
      if (item.tab === 'Movies') {
        return !activeTab || activeTab === 'Movies' || activeTab === 'TV Shows' || activeTab === 'Favorites';
      }
      return activeTab === item.tab;
    }
    return false;
  }

  private getActiveTabFromUrl(url: string): string | null {
    const qIndex = url.indexOf('?');
    if (qIndex === -1) return null;
    const params = new URLSearchParams(url.slice(qIndex + 1));
    return params.get('tab');
  }
}
