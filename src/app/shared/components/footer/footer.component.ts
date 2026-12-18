import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ThemeService } from '../../../services/theme/theme.service';

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [RouterLink],
  template: `
    <footer class="site-footer">
      <div class="container footer-inner">
        <div class="footer-brand">
          <a routerLink="/" class="footer-logo" aria-label="Nova Reel Home">
            <img [src]="logoSrc()" alt="Nova Reel" width="112" height="32" loading="lazy" />
          </a>
          <p class="footer-tagline">Discover movies, series, and tailored recommendations.</p>
        </div>

        <nav class="footer-nav" aria-label="Footer navigation">
          <a routerLink="/">Discover</a>
          <a routerLink="/" [queryParams]="{ tab: 'For You' }">For You</a>
          <a routerLink="/" [queryParams]="{ tab: 'Smart Recommendations' }">Smart Recs</a>
          <a routerLink="/" [queryParams]="{ tab: 'Guess the Movie' }">Guess Movie</a>
          <a routerLink="/watchlist">Watchlist</a>
        </nav>

        <div class="footer-meta">
          <span>&copy; {{ currentYear }} Nova Reel</span>
          <span class="footer-sep" aria-hidden="true">&middot;</span>
          <span>Data provided by <a href="https://www.themoviedb.org/" target="_blank" rel="noopener noreferrer">TMDB</a></span>
        </div>
      </div>
    </footer>
  `,
  styles: [`
    .site-footer {
      border-top: 1px solid var(--border-subtle);
      background-color: var(--bg-canvas);
      padding: 2.25rem 0;
      margin-top: 2rem;
    }

    .footer-inner {
      display: flex;
      flex-direction: column;
      gap: 1.5rem;
    }

    .footer-brand {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 0.75rem 1.5rem;
    }

    .footer-logo {
      display: inline-flex;
      align-items: center;

      img {
        height: 30px;
        width: auto;
        display: block;
      }
    }

    .footer-tagline {
      margin: 0;
      font-size: 0.85rem;
      color: var(--text-tertiary);
    }

    .footer-nav {
      display: flex;
      flex-wrap: wrap;
      gap: 0.65rem 1.35rem;

      a {
        font-size: 0.85rem;
        font-weight: 500;
        color: var(--text-secondary);
        text-decoration: none;
        transition: color var(--transition-fast);

        &:hover {
          color: var(--text-primary);
        }
      }
    }

    .footer-meta {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.45rem;
      padding-top: 1.25rem;
      border-top: 1px solid var(--border-subtle);
      font-size: 0.78rem;
      color: var(--text-tertiary);

      a {
        color: var(--text-secondary);
        text-decoration: none;

        &:hover {
          color: var(--text-primary);
          text-decoration: underline;
        }
      }
    }

    .footer-sep {
      opacity: 0.5;
    }
  `]
})
export class FooterComponent {
  private readonly themeService = inject(ThemeService);
  readonly currentYear = new Date().getFullYear();

  readonly logoSrc = computed(() =>
    this.themeService.isDark()
      ? '/assets/logo/nova_reel_logo_dark.svg'
      : '/assets/logo/nova_reel_logo.svg'
  );
}
