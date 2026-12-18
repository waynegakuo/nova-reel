import { Component, Input, Output, EventEmitter, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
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

  @Input() item!: Movie | TvShow;
  @Input() type: 'movie' | 'tvshow' | undefined = 'movie';
  @Input() showRemoveFromFavorites: boolean = false;
  @Input() showRemoveFromWatchlist: boolean = false;
  @Output() share = new EventEmitter<{ item: Movie | TvShow; type: string }>();
  @Output() removeFromFavorites = new EventEmitter<number>();
  @Output() removeFromWatchlist = new EventEmitter<number>();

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
