import { Component, Input, Output, EventEmitter, inject } from '@angular/core';
import { Analytics, logEvent } from '@angular/fire/analytics';
import { MediaGridComponent } from '../../shared/components/media-grid/media-grid.component';
import { MediaGridSkeletonComponent } from '../../shared/components/skeleton/media-grid-skeleton.component';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { Favorite, MovieDetails, TvShowDetails } from '../../models/media-details.model';
import { MediaService } from '../../services/media/media.service';

@Component({
  selector: 'app-favorites',
  standalone: true,
  imports: [MediaGridComponent, MediaGridSkeletonComponent, IconComponent],
  templateUrl: './favorites.component.html',
  styleUrl: './favorites.component.scss'
})
export class FavoritesComponent {
  private readonly mediaService = inject(MediaService);
  private readonly analytics = inject(Analytics);

  @Input() favorites: ((MovieDetails | TvShowDetails) & Favorite)[] = [];
  @Input() isLoading: boolean = false;
  @Input() error: string | null = null;

  @Output() shareMedia = new EventEmitter<any>();
  @Output() refreshFavorites = new EventEmitter<void>();

  onShareMedia(event: any): void {
    this.shareMedia.emit(event);
    logEvent(this.analytics, 'share_favorite', { media_type: event.type, media_id: event.item.id });
  }

  onRemoveFromFavorites(mediaId: number): void {
    this.mediaService.removeFavorite(mediaId).then(() => {
      this.refreshFavorites.emit();
      logEvent(this.analytics, 'remove_favorite', { media_id: mediaId });
    }).catch(error => {
      console.error('Error removing from favorites:', error);
    });
  }
}
