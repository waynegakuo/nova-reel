import { Component, PLATFORM_ID, effect, inject } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Observable } from 'rxjs';
import { MediaService } from '../../services/media/media.service';
import { AuthService } from '../../services/auth/auth.service';
import { ToastService } from '../../services/toast/toast.service';
import { MediaCardComponent } from '../../shared/components/media-card/media-card.component';
import { MediaGridSkeletonComponent } from '../../shared/components/skeleton/media-grid-skeleton.component';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { ReelCameraComponent } from '../../shared/components/reel-camera/reel-camera.component';
import { MovieDetails, TvShowDetails, Watchlist } from '../../models/media-details.model';
import { Movie, TvShow } from '../../models/media.model';

@Component({
  selector: 'app-watchlist',
  standalone: true,
  imports: [CommonModule, MediaCardComponent, MediaGridSkeletonComponent, IconComponent, ReelCameraComponent],
  templateUrl: './watchlist.component.html',
  styleUrl: './watchlist.component.scss'
})
export class WatchlistComponent {
  private mediaService = inject(MediaService);
  private authService = inject(AuthService);
  private toastService = inject(ToastService);
  private platformId = inject(PLATFORM_ID);

  watchlist$: Observable<((MovieDetails | TvShowDetails) & Watchlist)[]> = new Observable();
  isLoading = true;
  isAuthenticated = false;

  constructor() {
    effect(() => {
      const authLoading = this.authService.isLoading();
      const authed = this.authService.isAuthenticated();

      if (!isPlatformBrowser(this.platformId) || authLoading) {
        this.isLoading = true;
        return;
      }

      this.isAuthenticated = authed;
      if (authed) {
        this.loadWatchlist();
      } else {
        this.isLoading = false;
      }
    });
  }

  loadWatchlist() {
    this.isLoading = true;
    this.watchlist$ = this.mediaService.getWatchlist();
    this.watchlist$.subscribe({
      next: () => {
        this.isLoading = false;
      },
      error: (error) => {
        console.error('Error loading watchlist:', error);
        this.isLoading = false;
      }
    });
  }


  onShare(event: { item: Movie | TvShow, type: string }) {
    const title = 'title' in event.item ? event.item.title : event.item.name;
    const routeType = event.type === 'tv' || event.type === 'tvshow' ? 'tvshow' : 'movie';
    const shareUrl = `${window.location.origin}/details/${routeType}/${event.item.id}`;

    const copyLink = () => {
      navigator.clipboard?.writeText(shareUrl)
        .then(() => this.toastService.success('Link copied to clipboard'))
        .catch(() => this.toastService.error('Could not copy link to clipboard.'));
    };

    if (navigator.share) {
      navigator.share({
        title: `${title} — Nova Reel`,
        text: `Check out ${title} on Nova Reel`,
        url: shareUrl
      }).catch((error) => {
        if (error?.name !== 'AbortError') {
          copyLink();
        }
      });
    } else {
      copyLink();
    }
  }

  onShareWatchlist(watchlist: ((MovieDetails | TvShowDetails) & Watchlist)[]): void {
    // Create a simplified version of the watchlist for sharing
    const shareableWatchlist = watchlist.map(item => ({
      id: item.id,
      title: 'title' in item ? item.title : item.name,
      mediaType: item.mediaType,
      poster_path: item.poster_path,
      overview: item.overview,
      release_date: 'release_date' in item ? item.release_date : item.first_air_date,
      vote_average: item.vote_average
    }));

    // Encode the watchlist data for URL sharing
    const encodedWatchlist = btoa(JSON.stringify(shareableWatchlist));
    const shareUrl = `${window.location.origin}/shared-watchlist?data=${encodedWatchlist}`;

    if (navigator.share) {
      navigator.share({
        title: 'Check out my Nova Reel watchlist!',
        text: `I've shared my watchlist with ${watchlist.length} movie${watchlist.length !== 1 ? 's' : ''} and TV shows. Take a look!`,
        url: shareUrl
      }).catch(error => {
        if (error?.name !== 'AbortError') {
          this.fallbackShare(shareUrl);
        }
      });
    } else {
      this.fallbackShare(shareUrl);
    }
  }

  private fallbackShare(url: string): void {
    navigator.clipboard?.writeText(url).then(() => {
      this.toastService.success('Watchlist link copied to clipboard');
    }).catch(() => {
      this.toastService.error('Could not copy watchlist link.');
    });
  }

  onRemoveFromWatchlist(mediaId: number): void {
    this.mediaService.removeFromWatchlist(mediaId).then(() => {
      this.toastService.success('Removed from watchlist');
      this.loadWatchlist();
    }).catch(error => {
      console.error('Error removing from watchlist:', error);
      this.toastService.error('Failed to remove from watchlist.');
    });
  }
}
