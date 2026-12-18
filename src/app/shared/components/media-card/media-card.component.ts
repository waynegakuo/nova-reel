import { Component, ElementRef, Input, Output, EventEmitter, PLATFORM_ID, afterNextRender, inject, signal, viewChild } from '@angular/core';
import { DatePipe, isPlatformBrowser } from '@angular/common';
import { Router } from '@angular/router';
import { Movie, TvShow } from '../../../models/media.model';
import { IconComponent } from '../icon/icon.component';

@Component({
  selector: 'app-media-card',
  standalone: true,
  imports: [DatePipe, IconComponent],
  templateUrl: './media-card.component.html',
  styleUrl: './media-card.component.scss'
})
export class MediaCardComponent {
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly posterImg = viewChild<ElementRef<HTMLImageElement>>('posterImg');

  readonly imageLoaded = signal<boolean>(false);

  @Input() item!: Movie | TvShow;
  @Input() type: 'movie' | 'tvshow' | undefined = 'movie';
  @Input() showRemoveFromFavorites: boolean = false;
  @Input() showRemoveFromWatchlist: boolean = false;
  @Output() share = new EventEmitter<{ item: Movie | TvShow; type: string }>();
  @Output() removeFromFavorites = new EventEmitter<number>();
  @Output() removeFromWatchlist = new EventEmitter<number>();

  constructor() {
    afterNextRender(() => {
      if (!isPlatformBrowser(this.platformId) || this.imageLoaded()) return;
      const img = this.posterImg()?.nativeElement;
      if (img && img.complete && img.naturalWidth > 0) {
        this.imageLoaded.set(true);
      }
    });
  }

  onImageLoad(): void {
    this.imageLoaded.set(true);
  }

  onImageError(event: Event): void {
    const img = event.target as HTMLImageElement | null;
    if (img && !img.src.endsWith('assets/images/no-poster.png')) {
      img.removeAttribute('srcset');
      img.src = 'assets/images/no-poster.png';
    }
    this.imageLoaded.set(true);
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

  getImageUrl(posterPath: string): string {
    if (!posterPath) {
      return 'assets/images/no-poster.png';
    }
    if (posterPath.startsWith('http')) {
      return posterPath;
    }
    const path = posterPath.startsWith('/') ? posterPath : `/${posterPath}`;
    return `https://image.tmdb.org/t/p/w342${path}`;
  }

  getImageSrcSet(posterPath: string): string | null {
    if (!posterPath || posterPath.startsWith('http')) {
      return null;
    }
    const path = posterPath.startsWith('/') ? posterPath : `/${posterPath}`;
    return `https://image.tmdb.org/t/p/w342${path} 342w, https://image.tmdb.org/t/p/w500${path} 500w`;
  }
}
