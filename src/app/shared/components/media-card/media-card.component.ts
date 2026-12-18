import {
  Component,
  ElementRef,
  Input,
  Output,
  EventEmitter,
  OnInit,
  OnDestroy,
  PLATFORM_ID,
  afterNextRender,
  inject,
  signal,
  viewChild
} from '@angular/core';
import { DatePipe, isPlatformBrowser } from '@angular/common';
import { Router } from '@angular/router';
import { Observable, Subject, takeUntil } from 'rxjs';
import { Movie, TvShow } from '../../../models/media.model';
import { MovieDetails, TvShowDetails } from '../../../models/media-details.model';
import { MediaService } from '../../../services/media/media.service';
import { IconComponent } from '../icon/icon.component';
import { ReelCameraComponent } from '../reel-camera/reel-camera.component';

@Component({
  selector: 'app-media-card',
  standalone: true,
  imports: [DatePipe, IconComponent, ReelCameraComponent],
  templateUrl: './media-card.component.html',
  styleUrl: './media-card.component.scss'
})
export class MediaCardComponent implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly mediaService = inject(MediaService);
  private readonly posterImg = viewChild<ElementRef<HTMLImageElement>>('posterImg');
  private readonly destroy$ = new Subject<void>();

  readonly imageLoaded = signal<boolean>(false);
  readonly resolvedPosterPath = signal<string | null>(null);
  readonly showFallback = signal<boolean>(false);

  private hasTriedRecovery = false;

  @Input() item!: Movie | TvShow;
  @Input() type: 'movie' | 'tvshow' | undefined = 'movie';
  @Input() showRemoveFromFavorites: boolean = false;
  @Input() showRemoveFromWatchlist: boolean = false;
  @Output() share = new EventEmitter<{ item: Movie | TvShow; type: string }>();
  @Output() removeFromFavorites = new EventEmitter<number>();
  @Output() removeFromWatchlist = new EventEmitter<number>();

  constructor() {
    afterNextRender(() => {
      if (!isPlatformBrowser(this.platformId) || this.imageLoaded() || this.showFallback()) return;
      const img = this.posterImg()?.nativeElement;
      if (img && img.complete && img.naturalWidth > 0) {
        this.imageLoaded.set(true);
      }
    });
  }

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId) && !this.normalizePosterPath(this.item?.poster_path)) {
      this.recoverPosterFromTmdb();
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  onImageLoad(): void {
    this.imageLoaded.set(true);
  }

  onImageError(): void {
    if (isPlatformBrowser(this.platformId) && !this.hasTriedRecovery) {
      this.recoverPosterFromTmdb();
      return;
    }
    this.showFallback.set(true);
    this.imageLoaded.set(true);
  }

  private normalizePosterPath(posterPath: string | null | undefined): string {
    if (!posterPath) return '';
    const trimmed = posterPath.trim();
    if (!trimmed || trimmed === '/') return '';
    // Guard against accidentally slash-prefixed full URLs like "/https://..."
    if (trimmed.startsWith('/http://') || trimmed.startsWith('/https://')) {
      return trimmed.slice(1);
    }
    return trimmed;
  }

  private getEffectivePosterPath(): string {
    return this.normalizePosterPath(this.resolvedPosterPath() ?? this.item?.poster_path);
  }

  /**
   * Self-heals missing or hallucinated TMDB poster paths (e.g. from AI-generated
   * For You / Smart Recommendations) by resolving the verified poster via TMDB details or search.
   */
  private recoverPosterFromTmdb(): void {
    if (this.hasTriedRecovery) {
      this.showFallback.set(true);
      return;
    }
    this.hasTriedRecovery = true;

    const brokenPath = this.normalizePosterPath(this.item?.poster_path);
    const title = this.getTitle()?.trim();
    const isMovie = this.isMovie();
    const searchType: 'movie' | 'tv' = isMovie ? 'movie' : 'tv';

    const applyOrSearchFallback = () => {
      if (!title) {
        this.showFallback.set(true);
        return;
      }
      this.mediaService.searchMedia(title, searchType, 1)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (results) => {
            const match = results.find(r => !!r.poster_path && this.normalizePosterPath(r.poster_path) !== brokenPath);
            if (match?.poster_path) {
              this.imageLoaded.set(false);
              this.resolvedPosterPath.set(match.poster_path);
            } else {
              this.showFallback.set(true);
            }
          },
          error: () => this.showFallback.set(true)
        });
    };

    if (this.item?.id) {
      const details$: Observable<MovieDetails | TvShowDetails> = isMovie
        ? this.mediaService.getMovieDetails(this.item.id)
        : this.mediaService.getTVShowDetails(this.item.id);

      details$.pipe(takeUntil(this.destroy$)).subscribe({
        next: (details) => {
          const detailTitle = ('title' in details ? details.title : details.name) || '';
          const titleMatches = !title || this.titlesMatch(title, detailTitle);
          const candidate = this.normalizePosterPath(details?.poster_path);

          if (titleMatches && candidate && candidate !== brokenPath) {
            this.imageLoaded.set(false);
            this.resolvedPosterPath.set(candidate);
          } else {
            applyOrSearchFallback();
          }
        },
        error: () => applyOrSearchFallback()
      });
    } else {
      applyOrSearchFallback();
    }
  }

  private titlesMatch(a: string, b: string): boolean {
    const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
    const na = clean(a);
    const nb = clean(b);
    if (!na || !nb) return true;
    return na === nb || na.includes(nb) || nb.includes(na);
  }

  isMovie(): boolean {
    if (this.type === 'movie' || this.type === 'tvshow') {
      return this.type === 'movie';
    }
    return 'title' in this.item;
  }

  getTitle(): string {
    return this.isMovie()
      ? (this.item as Movie).title
      : (this.item as TvShow).name;
  }

  getReleaseDate(): string {
    return this.isMovie()
      ? (this.item as Movie).release_date
      : (this.item as TvShow).first_air_date;
  }

  onShare(event?: Event): void {
    event?.stopPropagation();
    this.share.emit({
      item: this.item,
      type: this.isMovie() ? 'movie' : 'tvshow'
    });
  }

  onViewDetails(): void {
    const type = this.isMovie() ? 'movie' : 'tvshow';
    this.router.navigate(['/details', type, this.item.id]);
  }

  onRemoveFromFavorites(event?: Event): void {
    event?.stopPropagation();
    this.removeFromFavorites.emit(this.item.id);
  }

  onRemoveFromWatchlist(event?: Event): void {
    event?.stopPropagation();
    this.removeFromWatchlist.emit(this.item.id);
  }

  getImageUrl(): string {
    const posterPath = this.getEffectivePosterPath();
    if (!posterPath) {
      return '';
    }
    if (posterPath.startsWith('http')) {
      return posterPath;
    }
    const path = posterPath.startsWith('/') ? posterPath : `/${posterPath}`;
    return `https://image.tmdb.org/t/p/w342${path}`;
  }

  getImageSrcSet(): string | null {
    const posterPath = this.getEffectivePosterPath();
    if (!posterPath || posterPath.startsWith('http')) {
      return null;
    }
    const path = posterPath.startsWith('/') ? posterPath : `/${posterPath}`;
    return `https://image.tmdb.org/t/p/w342${path} 342w, https://image.tmdb.org/t/p/w500${path} 500w`;
  }
}
