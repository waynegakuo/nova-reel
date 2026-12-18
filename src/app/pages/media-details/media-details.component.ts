import {Component, OnInit, inject, signal, OnDestroy, effect} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { MediaService } from '../../services/media/media.service';
import { TriviaService } from '../../services/trivia/trivia.service';
import { AiReviewChatComponent } from '../../components/ai-review-chat/ai-review-chat.component';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { MediaGridSkeletonComponent } from '../../shared/components/skeleton/media-grid-skeleton.component';
import { MovieDetails, TvShowDetails, ProductionCompany, Network, Crew, Video, PersonDetails } from '../../models/media-details.model';
import { WatchProvidersResponse } from '../../models/watch-providers.model';
import { TriviaGameRequest } from '../../models/trivia.model';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import {Subject, Subscription, takeUntil} from 'rxjs';
import { AuthService } from '../../services/auth/auth.service';
import { ToastService } from '../../services/toast/toast.service';
import { Analytics, logEvent } from '@angular/fire/analytics';
import { SeoService } from '../../services/seo/seo.service';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-media-details',
  standalone: true,
  imports: [CommonModule, AiReviewChatComponent, IconComponent, MediaGridSkeletonComponent],
  templateUrl: './media-details.component.html',
  styleUrl: './media-details.component.scss'
})
export class MediaDetailsComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  router = inject(Router); // Made public for template access
  private mediaService = inject(MediaService);
  private triviaService = inject(TriviaService);
  private sanitizer = inject(DomSanitizer);
  private authService = inject(AuthService);
  private toastService = inject(ToastService);
  private analytics = inject(Analytics);
  private seoService = inject(SeoService);

  // Signals
  mediaType = signal<'movie' | 'tvshow'>('movie');
  mediaId = signal<number>(0);
  isLoading = signal<boolean>(true);
  error = signal<string | null>(null);
  movieDetails = signal<MovieDetails | null>(null);
  tvShowDetails = signal<TvShowDetails | null>(null);
  trailerUrl = signal<SafeResourceUrl | null>(null);
  showTrailer = signal<boolean>(false);
  isTrailerClosing = signal<boolean>(false);
  notification = signal<{message: string, type: 'success' | 'error'} | null>(null);
  isFavorited = signal<boolean>(false);
  isInWatchlist = signal<boolean>(false);
  watchProviders = signal<WatchProvidersResponse | null>(null);
  selectedCountry = signal<string>('');
  availableCountries = signal<string[]>([]);
  isWatchProvidersExpanded = signal<boolean>(true);
  visibleCastCount = signal<number>(10);

  // Cast modal signals
  isCastModalOpen = signal<boolean>(false);
  isCastModalClosing = signal<boolean>(false);
  selectedPerson = signal<PersonDetails | null>(null);
  isLoadingPerson = signal<boolean>(false);
  activeCastTab = signal<'movie' | 'tv'>('movie');

  // Authentication signals
  isAuthenticated = signal<boolean>(false);
  Object = Object;
  Math = Math;

  // Subject for managing subscriptions
  private destroy$ = new Subject<void>();

  constructor() {
    // Create an effect to track authentication state changes
    effect(() => {
      // This will run whenever authService.isAuthenticated signal changes
      this.isAuthenticated.set(this.authService.isAuthenticated());
    });
  }

  ngOnInit(): void {

    this.route.paramMap.subscribe(params => {
      const type = params.get('type');
      const id = params.get('id');

      if (!type || !id) {
        this.error.set('Invalid URL parameters');
        this.isLoading.set(false);
        return;
      }

      if (type !== 'movie' && type !== 'tvshow') {
        this.error.set('Invalid media type');
        this.isLoading.set(false);
        return;
      }

      const mediaId = parseInt(id, 10);
      if (isNaN(mediaId)) {
        this.error.set('Invalid media ID');
        this.isLoading.set(false);
        return;
      }

      this.mediaType.set(type as 'movie' | 'tvshow');
      this.mediaId.set(mediaId);
      this.loadMediaDetails();
      if (this.analytics) {
        logEvent(this.analytics, 'view_media_details', { media_type: type, media_id: mediaId });
      }
    });
  }

  private detailsSub?: Subscription;
  private providersSub?: Subscription;

  loadMediaDetails(): void {
    const isSameLoaded =
      (this.mediaType() === 'movie' && this.movieDetails()?.id === this.mediaId()) ||
      (this.mediaType() === 'tvshow' && this.tvShowDetails()?.id === this.mediaId());
    let emittedSync = false;

    this.error.set(null);
    this.isFavorited.set(false); // Reset favorite status
    this.isInWatchlist.set(false); // Reset watchlist status
    this.watchProviders.set(null); // Reset watch providers
    this.detailsSub?.unsubscribe();

    if (this.mediaType() === 'movie') {
      this.detailsSub = this.mediaService.getMovieDetails(this.mediaId()).pipe(takeUntil(this.destroy$)).subscribe({
        next: (details) => {
          emittedSync = true;
          this.movieDetails.set(details);
          this.isLoading.set(false);
          this.updateSeo(details);

          // Check if this movie is in favorites and watchlist
          this.checkFavoriteStatus();
          this.checkWatchlistStatus();
          this.loadWatchProviders();
        },
        error: (err) => {
          console.error('Error fetching movie details:', err);
          this.error.set('Failed to load movie details. Please try again later.');
          this.isLoading.set(false);
        }
      });
    } else {
      this.detailsSub = this.mediaService.getTVShowDetails(this.mediaId()).pipe(takeUntil(this.destroy$)).subscribe({
        next: (details) => {
          emittedSync = true;
          this.tvShowDetails.set(details);
          this.isLoading.set(false);
          this.updateSeo(details);

          // Check if this TV show is in favorites and watchlist
          this.checkFavoriteStatus();
          this.checkWatchlistStatus();
          this.loadWatchProviders();
        },
        error: (err) => {
          console.error('Error fetching TV show details:', err);
          this.error.set('Failed to load TV show details. Please try again later.');
          this.isLoading.set(false);
        }
      });
    }

    if (!emittedSync && !isSameLoaded) {
      this.isLoading.set(true);
    }
  }

  loadWatchProviders(): void {
    const type = this.mediaType() === 'movie' ? 'movie' : 'tv';
    this.providersSub?.unsubscribe();
    this.providersSub = this.mediaService.getWatchProviders(this.mediaId(), type)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (providers) => {
          this.watchProviders.set(providers);
          if (providers && providers.results) {
            const countries = Object.keys(providers.results).sort((a, b) => {
              // Prioritize KE, then alphabetically
              if (a === 'KE') return -1;
              if (b === 'KE') return 1;
              return a.localeCompare(b);
            });

            this.availableCountries.set(countries);

            if (countries.length > 0) {
              // Set default country to KE if available, otherwise first available
              const defaultCountry = countries.includes('KE') ? 'KE' : countries[0];
              this.selectedCountry.set(defaultCountry);
            }
          }
        },
        error: (err) => {
          console.error('Error fetching watch providers:', err);
        }
      });
  }

  /**
   * Handles country selection change
   * @param event - The change event from the select element
   */
  onCountryChange(event: Event): void {
    const select = event.target as HTMLSelectElement;
    this.selectedCountry.set(select.value);
  }

  /**
   * Checks if the current media item is in favorites
   */
  private checkFavoriteStatus(): void {
    if (this.mediaId() > 0) {
      this.mediaService.checkFavoriteStatus(this.mediaId()).pipe(takeUntil(this.destroy$)).subscribe({
        next: (isFavorited) => {
          this.isFavorited.set(isFavorited);
        },
        error: (err) => {
          console.error('Error checking favorite status:', err);
          // Default to not favorited in case of error
          this.isFavorited.set(false);
        }
      });
    }
  }

  /**
   * Checks if the current media item is in watchlist
   */
  private checkWatchlistStatus(): void {
    if (this.mediaId() > 0) {
      this.mediaService.checkWatchlistStatus(this.mediaId()).pipe(takeUntil(this.destroy$)).subscribe({
        next: (isInWatchlist) => {
          this.isInWatchlist.set(isInWatchlist);
        },
        error: (err) => {
          console.error('Error checking watchlist status:', err);
          // Default to not in watchlist in case of error
          this.isInWatchlist.set(false);
        }
      });
    }
  }

  /**
   * Gets the full image URL for different image types
   * @param path - The image path
   * @param type - The type of image (poster, backdrop, profile, logo)
   * @returns The full image URL
   */
  getImageUrl(path: string | null, type: 'poster' | 'backdrop' | 'profile' | 'logo'): string {
    if (!path) {
      // Return fallback image based on type
      return type === 'profile'
        ? 'assets/images/no-profile.png'
        : type === 'backdrop'
          ? 'assets/images/no-poster.png'
          : 'assets/images/no-poster.png';
    }

    // Check if the path already includes the base URL
    if (path.startsWith('http')) {
      return path;
    }

    // TMDB image base URL with size based on type
    let baseUrl = 'https://image.tmdb.org/t/p/';

    switch (type) {
      case 'poster':
        baseUrl += 'w500';
        break;
      case 'backdrop':
        baseUrl += 'w1280';
        break;
      case 'profile':
        baseUrl += 'w185';
        break;
      case 'logo':
        baseUrl += 'w92';
        break;
    }

    // Ensure the path starts with a slash
    const imagePath = path.startsWith('/') ? path : `/${path}`;

    return `${baseUrl}${imagePath}`;
  }

  /**
   * Formats runtime in minutes to hours and minutes
   * @param minutes - The runtime in minutes
   * @returns Formatted runtime string (e.g., "2h 15m")
   */
  formatRuntime(minutes: number): string {
    if (!minutes) return 'N/A';

    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;

    if (hours === 0) {
      return `${remainingMinutes}m`;
    } else if (remainingMinutes === 0) {
      return `${hours}h`;
    } else {
      return `${hours}h ${remainingMinutes}m`;
    }
  }

  /**
   * Formats currency values
   * @param value - The currency value
   * @returns Formatted currency string (e.g., "$1,000,000")
   */
  formatCurrency(value: number): string {
    if (!value) return 'N/A';
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0
    }).format(value);
  }

  /**
   * Gets the language name from ISO code
   * @param code - The ISO language code
   * @returns The language name
   */
  getLanguageName(code: string): string {
    if (!code) return 'Unknown';

    try {
      const displayNames = new Intl.DisplayNames(['en'], { type: 'language' });
      return displayNames.of(code) || code;
    } catch (e) {
      // Fallback for common language codes if Intl fails or code is invalid
      const languages: Record<string, string> = {
        'en': 'English',
        'es': 'Spanish',
        'fr': 'French',
        'de': 'German',
        'it': 'Italian',
        'ja': 'Japanese',
        'ko': 'Korean',
        'zh': 'Chinese',
        'ru': 'Russian',
        'pt': 'Portuguese',
        'hi': 'Hindi'
      };
      return languages[code.toLowerCase()] || code;
    }
  }

  /**
   * Gets the country name from ISO code
   * @param code - The ISO country code (e.g., 'US', 'GB')
   * @returns The country name or the code itself
   */
  getCountryName(code: string): string {
    if (!code) return '';

    try {
      const displayNames = new Intl.DisplayNames(['en'], { type: 'region' });
      return displayNames.of(code.toUpperCase()) || code;
    } catch (e) {
      // Fallback for common country codes if Intl fails or code is invalid
      const countries: Record<string, string> = {
        'US': 'United States',
        'GB': 'United Kingdom',
        'CA': 'Canada',
        'AU': 'Australia',
        'SG': 'Singapore',
        'IN': 'India',
        'DE': 'Germany',
        'FR': 'France',
        'JP': 'Japan',
        'KR': 'South Korea',
        'BR': 'Brazil',
        'MX': 'Mexico',
        'ES': 'Spain',
        'IT': 'Italy'
      };
      return countries[code.toUpperCase()] || code;
    }
  }

  /**
   * Formats production company names
   * @param companies - Array of production companies
   * @returns Comma-separated list of company names
   */
  getProductionCompanies(companies: ProductionCompany[]): string {
    if (!companies || companies.length === 0) return 'N/A';
    return companies.map(company => company.name).join(', ');
  }

  /**
   * Formats network names
   * @param networks - Array of networks
   * @returns Comma-separated list of network names
   */
  getNetworks(networks: Network[]): string {
    if (!networks || networks.length === 0) return 'N/A';
    return networks.map(network => network.name).join(', ');
  }

  /**
   * Filters and returns key crew members (director, writer, producer)
   * @param crew - Array of crew members
   * @returns Filtered array of key crew members
   */
  getKeyCrewMembers(crew: Crew[]): Crew[] {
    if (!crew || crew.length === 0) return [];

    // Get unique crew members by job
    const keyJobs = ['Director', 'Screenplay', 'Writer', 'Producer', 'Executive Producer'];
    const uniqueCrewMembers = new Map<string, Crew>();

    crew.forEach(member => {
      if (keyJobs.includes(member.job) && !uniqueCrewMembers.has(member.job)) {
        uniqueCrewMembers.set(member.job, member);
      }
    });

    return Array.from(uniqueCrewMembers.values());
  }

  /**
   * Gets the key of the first video that is of type 'Trailer'
   * @param videos - The array of videos
   * @returns The key of the first trailer, or the first video key if no trailer is found, or null if no videos
   */
  getTrailerKey(videos: Video[]): string | null {
    if (!videos || videos.length === 0) return null;

    const trailer = videos.find(v => v.type === 'Trailer');
    return trailer ? trailer.key : videos[0].key;
  }

  /**
   * Gets the YouTube thumbnail URL
   * @param key - The YouTube video key
   * @returns The thumbnail URL
   */
  getYouTubeThumbnail(key: string): string {
    if (!key) return 'assets/images/no-image.jpg';
    return `https://img.youtube.com/vi/${key}/mqdefault.jpg`;
  }

  /**
   * Opens a YouTube trailer in a modal
   * @param key - The YouTube video key
   */
  playTrailer(key: string): void {
    if (!key) return;
    logEvent(this.analytics, 'play_trailer', { media_type: this.mediaType(), media_id: this.mediaId(), video_key: key });

    const url = `https://www.youtube.com/embed/${key}?autoplay=1`;
    this.trailerUrl.set(this.sanitizer.bypassSecurityTrustResourceUrl(url));
    this.showTrailer.set(true);
  }

  /**
   * Closes the trailer modal
   */
  closeTrailer(): void {
    this.isTrailerClosing.set(true);
    setTimeout(() => {
      this.showTrailer.set(false);
      this.isTrailerClosing.set(false);
      this.trailerUrl.set(null);
    }, 300); // Matches animation duration
  }

  /**
   * Shares the current media via Web Share API or copies link with toast feedback
   */
  shareMedia(): void {
    logEvent(this.analytics, 'share_media_details', { media_type: this.mediaType(), media_id: this.mediaId() });
    const title = this.movieDetails()?.title || this.tvShowDetails()?.name || 'this title';
    const shareUrl = window.location.href;

    const copyLink = () => {
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(shareUrl)
          .then(() => this.toastService.success('Link copied to clipboard'))
          .catch(() => this.toastService.error('Could not copy link to clipboard.'));
      } else {
        this.toastService.info(`Share link: ${shareUrl}`);
      }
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

  /**
   * Toggles the visibility of watch providers section
   */
  toggleWatchProviders(): void {
    this.isWatchProvidersExpanded.update(v => !v);
  }

  showMoreCast(): void {
    this.visibleCastCount.update(v => v + 10);
  }

  showLessCast(): void {
    this.visibleCastCount.set(10);
  }

  /**
   * Navigates to another media details page
   * @param type - The media type ('movie' or 'tvshow')
   * @param id - The media ID
   */
  navigateToDetails(type: 'movie' | 'tvshow', id: number): void {
    // Navigate to the details page
    this.router.navigate(['/details', type, id]);
  }

  /**
   * Toggles the favorite status of the current media item
   * @param mediaType - The type of media ('movie' or 'tvshow')
   */
  toggleFavorite(mediaType: 'movie' | 'tvshow'): void {
    // Clear any existing notification
    this.notification.set(null);

    // Check if user is authenticated
    if (!this.isAuthenticated()) {
      this.notification.set({
        message: 'Please sign in to add items to your favorites',
        type: 'error'
      });
      return;
    }

    try {
      if (this.isFavorited()) {
        // Remove from favorites
        this.mediaService.removeFavorite(this.mediaId())
          .then(() => {
            // Update favorite status
            this.isFavorited.set(false);
            logEvent(this.analytics, 'remove_from_favorites', { media_type: mediaType, media_id: this.mediaId() });

            // Show success notification
            const mediaName = mediaType === 'movie'
              ? this.movieDetails()?.title
              : this.tvShowDetails()?.name;

            this.notification.set({
              message: `${mediaName} has been removed from your favorites`,
              type: 'success'
            });

            // Clear notification after 3 seconds
            setTimeout(() => this.notification.set(null), 3000);
          })
          .catch(error => {
            console.error('Error removing from favorites:', error);
            this.notification.set({
              message: 'Failed to remove from favorites. Please try again.',
              type: 'error'
            });
          });
      } else {
        // Add to favorites
        if (mediaType === 'movie' && this.movieDetails()) {
          // Add movie to favorites
          this.mediaService.addFavorites(this.movieDetails()!, 'movie')
            .then(() => {
              // Update favorite status
              this.isFavorited.set(true);
              logEvent(this.analytics, 'add_to_favorites', { media_type: mediaType, media_id: this.mediaId() });

              // Show success notification
              this.notification.set({
                message: `${this.movieDetails()!.title} has been added to your favorites`,
                type: 'success'
              });

              // Clear notification after 3 seconds
              setTimeout(() => this.notification.set(null), 3000);
            })
            .catch(error => {
              console.error('Error adding movie to favorites:', error);
              this.notification.set({
                message: 'Failed to add movie to favorites. Please try again.',
                type: 'error'
              });
            });
        } else if (mediaType === 'tvshow' && this.tvShowDetails()) {
          // Add TV show to favorites
          this.mediaService.addFavorites(this.tvShowDetails()!, 'tvshow')
            .then(() => {
              // Update favorite status
              this.isFavorited.set(true);
              logEvent(this.analytics, 'add_to_favorites', { media_type: mediaType, media_id: this.mediaId() });

              // Show success notification
              this.notification.set({
                message: `${this.tvShowDetails()!.name} has been added to your favorites`,
                type: 'success'
              });

              // Clear notification after 3 seconds
              setTimeout(() => this.notification.set(null), 3000);
            })
            .catch(error => {
              console.error('Error adding TV show to favorites:', error);
              this.notification.set({
                message: 'Failed to add TV show to favorites. Please try again.',
                type: 'error'
              });
            });
        } else {
          // No valid media details available
          this.notification.set({
            message: 'Unable to add to favorites. Media details not available.',
            type: 'error'
          });
        }
      }
    } catch (error) {
      console.error('Error in toggleFavorite:', error);
      this.notification.set({
        message: 'An unexpected error occurred. Please try again.',
        type: 'error'
      });
    }
  }

  /**
   * Toggles the watchlist status of the current media item
   * @param mediaType - The type of media ('movie' or 'tvshow')
   */
  toggleWatchlist(mediaType: 'movie' | 'tvshow'): void {
    // Clear any existing notification
    this.notification.set(null);

    // Check if user is authenticated
    if (!this.isAuthenticated()) {
      this.notification.set({
        message: 'Please sign in to add items to your watchlist',
        type: 'error'
      });
      return;
    }

    try {
      if (this.isInWatchlist()) {
        // Remove from watchlist
        this.mediaService.removeFromWatchlist(this.mediaId(), false)
          .then(() => {
            // Update watchlist status
            this.isInWatchlist.set(false);
            logEvent(this.analytics, 'remove_from_watchlist', { media_type: mediaType, media_id: this.mediaId() });

            // Show success notification
            const mediaName = mediaType === 'movie'
              ? this.movieDetails()?.title
              : this.tvShowDetails()?.name;

            this.notification.set({
              message: `${mediaName} has been removed from your watchlist`,
              type: 'success'
            });

            // Clear notification after 3 seconds
            setTimeout(() => this.notification.set(null), 3000);
          })
          .catch(error => {
            console.error('Error removing from watchlist:', error);
            this.notification.set({
              message: 'Failed to remove from watchlist. Please try again.',
              type: 'error'
            });
          });
      } else {
        // Add to watchlist
        if (mediaType === 'movie' && this.movieDetails()) {
          // Add movie to watchlist
          this.mediaService.addToWatchlist(this.movieDetails()!, 'movie', false)
            .then(() => {
              // Update watchlist status
              this.isInWatchlist.set(true);
              logEvent(this.analytics, 'add_to_watchlist', { media_type: mediaType, media_id: this.mediaId() });

              // Show success notification
              this.notification.set({
                message: `${this.movieDetails()!.title} has been added to your watchlist`,
                type: 'success'
              });

              // Clear notification after 3 seconds
              setTimeout(() => this.notification.set(null), 3000);
            })
            .catch(error => {
              console.error('Error adding movie to watchlist:', error);
              this.notification.set({
                message: 'Failed to add movie to watchlist. Please try again.',
                type: 'error'
              });
            });
        } else if (mediaType === 'tvshow' && this.tvShowDetails()) {
          // Add TV show to watchlist
          this.mediaService.addToWatchlist(this.tvShowDetails()!, 'tvshow', false)
            .then(() => {
              // Update watchlist status
              this.isInWatchlist.set(true);
              logEvent(this.analytics, 'add_to_watchlist', { media_type: mediaType, media_id: this.mediaId() });

              // Show success notification
              this.notification.set({
                message: `${this.tvShowDetails()!.name} has been added to your watchlist`,
                type: 'success'
              });

              // Clear notification after 3 seconds
              setTimeout(() => this.notification.set(null), 3000);
            })
            .catch(error => {
              console.error('Error adding TV show to watchlist:', error);
              this.notification.set({
                message: 'Failed to add TV show to watchlist. Please try again.',
                type: 'error'
              });
            });
        } else {
          // No valid media details available
          this.notification.set({
            message: 'Unable to add to watchlist. Media details not available.',
            type: 'error'
          });
        }
      }
    } catch (error) {
      console.error('Error in toggleWatchlist:', error);
      this.notification.set({
        message: 'An unexpected error occurred. Please try again.',
        type: 'error'
      });
    }
  }

  /**
   * Starts a trivia challenge for the current media item
   */
  startTrivia(): void {
    // Clear any existing notification
    this.notification.set(null);

    // Check if user is authenticated
    if (!this.isAuthenticated()) {
      this.notification.set({
        message: 'Please sign in to play trivia challenges',
        type: 'error'
      });
      return;
    }

    // Prepare trivia request
    const triviaRequest: TriviaGameRequest = {
      mediaId: this.mediaId(),
      mediaType: this.mediaType() === 'tvshow' ? 'tv' : 'movie',
      questionCount: 5,
      difficulty: 'mixed'
    };
    logEvent(this.analytics, 'start_trivia', { media_type: triviaRequest.mediaType, media_id: triviaRequest.mediaId, difficulty: triviaRequest.difficulty });

    // Navigate to trivia with query parameters
    this.router.navigate(['/trivia'], {
      queryParams: {
        mediaType: triviaRequest.mediaType,
        mediaId: triviaRequest.mediaId,
        questionCount: triviaRequest.questionCount,
        difficulty: triviaRequest.difficulty
      }
    });
  }

  /**
   * Opens the cast modal and loads person details
   * @param personId - The ID of the person to load
   */
  openCastModal(personId: number): void {
    this.isCastModalOpen.set(true);
    this.isLoadingPerson.set(true);
    this.selectedPerson.set(null);
    this.activeCastTab.set('movie'); // Reset to movies tab

    this.mediaService.getPersonDetails(personId).pipe(takeUntil(this.destroy$)).subscribe({
      next: (person) => {
        this.selectedPerson.set(person);
        this.isLoadingPerson.set(false);
      },
      error: (err) => {
        console.error('Error loading person details:', err);
        this.isLoadingPerson.set(false);
        this.notification.set({
          message: 'Failed to load cast details. Please try again.',
          type: 'error'
        });
        setTimeout(() => this.notification.set(null), 3000);
      }
    });
  }

  /**
   * Closes the cast modal
   */
  closeCastModal(): void {
    this.isCastModalClosing.set(true);
    setTimeout(() => {
      this.isCastModalOpen.set(false);
      this.isCastModalClosing.set(false);
      this.selectedPerson.set(null);
    }, 300); // Matches animation duration
  }

  /**
   * Filters person credits based on media type (Movies or TV Shows)
   */
  getFilteredCredits(): any[] {
    const person = this.selectedPerson();
    if (!person || !person.combined_credits || !person.combined_credits.cast) return [];

    const type = this.activeCastTab();

    return person.combined_credits.cast
      .filter((item: any) => {
        if (type === 'movie') {
          return item.media_type === 'movie' || (item.title && !item.name);
        } else {
          return item.media_type === 'tv' || (item.name && !item.title);
        }
      })
      .filter((m: any) => m.poster_path) // Ensure it has a poster
      .sort((a: any, b: any) => {
        // Sort by year descending, then popularity
        const dateA = new Date(a.release_date || a.first_air_date || 0).getTime();
        const dateB = new Date(b.release_date || b.first_air_date || 0).getTime();
        if (dateB !== dateA) return dateB - dateA;
        return (b.popularity || 0) - (a.popularity || 0);
      })
      .slice(0, 20);
  }

  setCastTab(tab: 'movie' | 'tv'): void {
    this.activeCastTab.set(tab);
  }

  private updateSeo(details: MovieDetails | TvShowDetails): void {
    const isMovie = this.mediaType() === 'movie';
    const movie = details as MovieDetails;
    const tvShow = details as TvShowDetails;

    const title = isMovie ? movie.title : tvShow.name;
    const releaseDate = isMovie ? movie.release_date : tvShow.first_air_date;
    const year = releaseDate ? new Date(releaseDate).getFullYear() : null;
    const genres = details.genres?.map(g => g.name).join(', ') || '';

    const rawDescription = details.overview?.trim();
    const description = rawDescription
      ? (rawDescription.length > 160 ? rawDescription.slice(0, 157) + '...' : rawDescription)
      : `Watch ${title} on Nova Reel`;

    const imagePath = details.backdrop_path || details.poster_path;
    const imageUrl = imagePath ? `https://image.tmdb.org/t/p/w1280${imagePath}` : undefined;

    const pageUrl = `${environment.siteUrl}/details/${this.mediaType()}/${this.mediaId()}`;

    this.seoService.updateSeoData({
      title: year ? `${title} (${year})` : title,
      description,
      image: imageUrl,
      url: pageUrl,
      type: isMovie ? 'video.movie' : 'video.tv_show',
      keywords: [title, genres, isMovie ? 'movie' : 'TV show', 'watch online', 'Nova Reel']
        .filter(Boolean)
        .join(', ')
    });

    const directors = details.credits?.crew
      ?.filter(c => c.job === 'Director')
      .map(c => ({ '@type': 'Person', name: c.name }));

    const actors = details.credits?.cast
      ?.slice(0, 5)
      .map(c => ({ '@type': 'Person', name: c.name }));

    const rating = details.vote_count > 0
      ? {
          '@type': 'AggregateRating',
          ratingValue: details.vote_average.toFixed(1),
          ratingCount: details.vote_count,
          bestRating: '10',
          worstRating: '0'
        }
      : undefined;

    const jsonLd = isMovie
      ? {
          '@context': 'https://schema.org',
          '@type': 'Movie',
          name: movie.title,
          description: details.overview,
          image: imageUrl,
          datePublished: movie.release_date,
          genre: details.genres?.map(g => g.name),
          ...(rating && { aggregateRating: rating }),
          ...(directors?.length && { director: directors }),
          ...(actors?.length && { actor: actors }),
          url: pageUrl
        }
      : {
          '@context': 'https://schema.org',
          '@type': 'TVSeries',
          name: tvShow.name,
          description: details.overview,
          image: imageUrl,
          datePublished: tvShow.first_air_date,
          genre: details.genres?.map(g => g.name),
          numberOfEpisodes: tvShow.number_of_episodes,
          numberOfSeasons: tvShow.number_of_seasons,
          ...(rating && { aggregateRating: rating }),
          ...(actors?.length && { actor: actors }),
          url: pageUrl
        };

    this.seoService.setJsonLd(jsonLd);
  }

  ngOnDestroy(): void {
    this.seoService.removeJsonLd();
    this.detailsSub?.unsubscribe();
    this.providersSub?.unsubscribe();
    // Complete the subject to unsubscribe from all subscriptions
    this.destroy$.next();
    this.destroy$.complete();
  }
}
