import { Component, ElementRef, HostListener, PLATFORM_ID, afterNextRender, computed, effect, inject, OnDestroy, OnInit, signal, viewChild } from '@angular/core';
import { DatePipe, isPlatformBrowser } from '@angular/common';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';

import { Movie, TvShow } from '../../models/media.model';
import { MediaService } from '../../services/media/media.service';
import { AuthService } from '../../services/auth/auth.service';
import { ToastService } from '../../services/toast/toast.service';
import { Observable, Subject, Subscription, takeUntil } from 'rxjs';
import { MovieDetails, TvShowDetails, Favorite, Video } from '../../models/media-details.model';
import { AiRecommendation } from '../../models/ai-recommendations.model';
import { SearchBarComponent } from '../../shared/components/search/search-bar/search-bar.component';
import { SearchResultsComponent } from '../../shared/components/search/search-results/search-results.component';
import { RecommendationHistoryService } from '../../services/recommendation-history/recommendation-history.service';
import { RecommendationHistoryEntry } from '../../models/recommendation-history.model';
import { TabNavigationComponent, TabItem } from '../../shared/components/tab-navigation/tab-navigation.component';
import { CategoryItem } from '../../shared/components/category-selector/category-selector.component';
import { MoviesAndTvShowsComponent } from '../../components/movies-and-tv-shows/movies-and-tv-shows.component';
import { FavoritesComponent } from '../../components/favorites/favorites.component';
import { ForYouComponent } from '../../components/for-you/for-you.component';
import { SmartRecommendationsComponent } from '../../components/smart-recommendations/smart-recommendations.component';
import { GuessTheMovieComponent } from '../../components/guess-the-movie/guess-the-movie.component';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { ReelCameraComponent } from '../../shared/components/reel-camera/reel-camera.component';
import { MediaGridSkeletonComponent } from '../../shared/components/skeleton/media-grid-skeleton.component';
import { Analytics, logEvent } from '@angular/fire/analytics';
import { SeoService } from '../../services/seo/seo.service';
import { environment } from '../../../environments/environment';

type HeroMediaItem = Movie | TvShow | ((MovieDetails | TvShowDetails) & Favorite);

@Component({
  selector: 'app-landing-page',
  imports: [
    DatePipe,
    SearchBarComponent,
    SearchResultsComponent,
    TabNavigationComponent,
    MoviesAndTvShowsComponent,
    FavoritesComponent,
    ForYouComponent,
    SmartRecommendationsComponent,
    GuessTheMovieComponent,
    IconComponent,
    ReelCameraComponent,
    MediaGridSkeletonComponent
  ],
  templateUrl: './landing-page.component.html',
  standalone: true,
  styleUrl: './landing-page.component.scss'
})
export class LandingPageComponent implements OnInit, OnDestroy {
  title = signal('nova-reel');

  // Using signals for reactive state management
  movies = signal<Movie[]>([]);
  tvShows = signal<TvShow[]>([]);
  favorites = signal<((MovieDetails | TvShowDetails) & Favorite)[]>([]);

  // Separate properties for For You tab (favorites-based recommendations)
  forYouRecommendations = signal<AiRecommendation[]>([]);
  forYouRecommendationReasoning = signal<string | null>(null);

  // Separate properties for Smart Recommendations tab (natural language-based recommendations)
  smartRecommendations = signal<AiRecommendation[]>([]);
  smartRecommendationReasoning = signal<string | null>(null);

  naturalLanguageQuery = signal<string>('');
  activeTab = signal<string>('Movies');
  activeMovieCategory = signal<string>('popular');
  activeTVShowCategory = signal<string>('popular');

  // Per-tab loading states (prevents background tab fetches from hiding active cached content)
  isLoadingMovies = signal<boolean>(false);
  isRefreshingMovies = signal<boolean>(false);
  isLoadingTVShows = signal<boolean>(false);
  isRefreshingTVShows = signal<boolean>(false);
  isLoadingFavorites = signal<boolean>(false);
  isLoadingForYou = signal<boolean>(false);
  isLoadingSmartRecs = signal<boolean>(false);
  error = signal<string | null>(null);

  readonly isDiscoverLoading = computed(() =>
    this.activeTab() === 'TV Shows' ? this.isLoadingTVShows() : this.isLoadingMovies()
  );
  readonly isDiscoverRefreshing = computed(() =>
    this.activeTab() === 'TV Shows' ? this.isRefreshingTVShows() : this.isRefreshingMovies()
  );

  // Recommendation history signals
  recommendationHistory = signal<RecommendationHistoryEntry[]>([]);
  hasRecentHistory = signal<boolean>(false);
  selectedHistoryEntry = signal<RecommendationHistoryEntry | null>(null);
  showHistory = signal<boolean>(false);

  // Search related signals
  searchQuery = signal<string>('');
  searchResults = signal<(Movie | TvShow)[]>([]);
  isSearching = signal<boolean>(false);
  searchType = signal<'movie' | 'tv'>('movie');
  showSearchResults = signal<boolean>(false);

  // Cache for search results
  private searchResultsCache: { [key: string]: (Movie | TvShow)[] } = {};

  // Pagination signals
  currentMoviePage = signal<number>(1);
  currentTVShowPage = signal<number>(1);
  currentSearchPage = signal<number>(1);
  readonly MAX_PAGES = 5; // Maximum number of pages as per requirements

  // Static tabs array (Recent History is now integrated within Smart Recommendations)
  novaTabs = signal<string[]>(['Movies', 'TV Shows', 'Favorites', 'For You', 'Smart Recommendations', 'Guess the Movie']);

  // Analytics
  fireAnalytics = inject(Analytics);
  private seoService = inject(SeoService);

  // Discover tabs shown in the local catalog bar (AI tabs live in the top navbar)
  get discoverTabsConfig(): TabItem[] {
    return [
      { label: 'Movies', value: 'Movies' },
      { label: 'TV Shows', value: 'TV Shows' },
      { label: 'Favorites', value: 'Favorites' }
    ];
  }

  get tabsConfig(): TabItem[] {
    return [
      { label: 'Movies', value: 'Movies' },
      { label: 'TV Shows', value: 'TV Shows' },
      { label: 'Favorites', value: 'Favorites' },
      { label: 'For You', value: 'For You' },
      { label: 'Smart Recs', value: 'Smart Recommendations' },
      { label: 'Guess Movie', value: 'Guess the Movie' }
    ];
  }

  readonly isDiscoverTab = computed(() => {
    const tab = this.activeTab();
    return tab === 'Movies' || tab === 'TV Shows' || tab === 'Favorites';
  });

  readonly featuredIndex = signal<number>(0);

  readonly featuredPool = computed<HeroMediaItem[]>(() => {
    const tab = this.activeTab();
    let source: HeroMediaItem[];
    if (tab === 'Favorites') {
      const favs = this.favorites();
      source = favs.length > 0 ? favs : this.movies();
    } else {
      source = tab === 'TV Shows' ? this.tvShows() : this.movies();
    }
    if (!source.length) return [];
    const withBackdrop = source.filter(item => !!item.backdrop_path);
    return (withBackdrop.length ? withBackdrop : source).slice(0, 5);
  });

  readonly activeFeaturedIndex = computed(() => {
    const len = this.featuredPool().length;
    if (!len) return 0;
    return ((this.featuredIndex() % len) + len) % len;
  });

  readonly featuredItem = computed<HeroMediaItem | null>(() => {
    const pool = this.featuredPool();
    if (!pool.length) return null;
    return pool[this.activeFeaturedIndex()] ?? pool[0];
  });

  readonly featuredType = computed<'movie' | 'tv'>(() => {
    const tab = this.activeTab();
    if (tab === 'Favorites') {
      const item = this.featuredItem();
      if (item && 'mediaType' in item) {
        return item.mediaType === 'tvshow' ? 'tv' : 'movie';
      }
      if (item && 'name' in item && !('title' in item)) {
        return 'tv';
      }
      return 'movie';
    }
    return tab === 'TV Shows' ? 'tv' : 'movie';
  });

  readonly isShowingFavoriteHero = computed(() =>
    this.activeTab() === 'Favorites' && this.favorites().length > 0
  );

  // Dual-layer A/B backdrop state for smooth preloaded crossfades
  readonly backdropSlotA = signal<string>('');
  readonly backdropSlotB = signal<string>('');
  readonly activeBackdropSlot = signal<'A' | 'B'>('A');
  readonly hasHeroBackdrop = signal<boolean>(false);
  readonly displayedHero = signal<{ item: HeroMediaItem; type: 'movie' | 'tv'; isFavorite?: boolean } | null>(null);
  readonly animateHeroCopy = signal<boolean>(false);
  readonly isHeroLoading = signal<boolean>(false);

  private readonly backdropImgA = viewChild<ElementRef<HTMLImageElement>>('backdropImgA');
  private readonly catalogToolbar = viewChild<ElementRef<HTMLElement>>('catalogToolbar');
  private readonly preloadedBackdrops = new Set<string>();
  private initialBackdropRevealing = false;

  private moviesSub?: Subscription;
  private tvShowsSub?: Subscription;
  private loadedMovieKey = '';
  private loadedTVShowKey = '';

  // Hero trailer modal state
  readonly isLoadingTrailer = signal<boolean>(false);
  readonly showTrailerModal = signal<boolean>(false);
  readonly trailerEmbedUrl = signal<SafeResourceUrl | null>(null);
  readonly trailerMedia = signal<{ item: HeroMediaItem; type: 'movie' | 'tv' } | null>(null);

  private readonly platformId = inject(PLATFORM_ID);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly toastService = inject(ToastService);
  private readonly authService = inject(AuthService);
  private readonly trailerKeyCache = new Map<string, string | null>();
  private backdropLoadSeq = 0;
  private pendingAuthTab: 'For You' | 'Favorites' | null = null;

  constructor() {
    effect(() => {
      const item = this.featuredItem();
      const type = this.featuredType();
      const isFavorite = this.isShowingFavoriteHero();

      if (!item) return;

      const currentDisplayed = this.displayedHero();
      if (
        currentDisplayed &&
        currentDisplayed.item.id === item.id &&
        currentDisplayed.type === type &&
        Boolean(currentDisplayed.isFavorite) === isFavorite
      ) {
        if (this.isHeroLoading()) {
          // User navigated back to the already-loaded hero while another slide was fetching
          this.backdropLoadSeq++;
          this.isHeroLoading.set(false);
        }
        return;
      }

      const nextUrl = item.backdrop_path ? this.getBackdropUrl(item.backdrop_path) : '';
      this.transitionHero(item, type, nextUrl, isFavorite);
    });

    // If the SSR-hydrated first backdrop finished downloading before hydration, reveal it smoothly
    afterNextRender(() => {
      if (this.hasHeroBackdrop() || !this.backdropSlotA()) return;
      const img = this.backdropImgA()?.nativeElement;
      if (img && img.complete && img.naturalWidth > 0) {
        this.revealInitialBackdrop(img);
      }
    });

    // Resume authenticated tabs (For You / Favorites) once client-side Firebase Auth finishes restoring session
    effect(() => {
      const authLoading = this.authService.isLoading();
      this.authService.isAuthenticated(); // track auth changes (e.g. sign-in on For You / Favorites)
      if (!isPlatformBrowser(this.platformId) || authLoading) return;

      const tab = this.pendingAuthTab || (this.activeTab() === 'For You' || this.activeTab() === 'Favorites' ? this.activeTab() as 'For You' | 'Favorites' : null);
      if (!tab) return;

      if (tab === 'For You' && this.forYouRecommendations().length === 0 && (this.pendingAuthTab === 'For You' || (this.authService.isAuthenticated() && this.error()))) {
        this.pendingAuthTab = null;
        this.loadAiRecommendations(false, false, true, 'For You');
      } else if (tab === 'Favorites' && this.favorites().length === 0 && (this.pendingAuthTab === 'Favorites' || (this.authService.isAuthenticated() && this.error()))) {
        this.pendingAuthTab = null;
        this.loadFavorites();
      }
    });
  }

  /**
   * Synchronously commits the first hero when data is already available from SSR / TransferState
   * so client hydration matches server-rendered HTML with zero skeleton overlap or flicker.
   * Keeps `hasHeroBackdrop` false initially so the high-res backdrop glides in smoothly once decoded.
   */
  private syncInitialHeroIfNeeded(): void {
    if (this.displayedHero()) return;
    const item = this.featuredItem();
    if (!item) return;
    const type = this.featuredType();
    const url = item.backdrop_path ? this.getBackdropUrl(item.backdrop_path) : '';
    this.backdropSlotA.set(url);
    this.activeBackdropSlot.set('A');
    this.hasHeroBackdrop.set(false);
    this.animateHeroCopy.set(false);
    this.displayedHero.set({ item, type });
  }

  onInitialBackdropLoaded(event: Event): void {
    if (this.hasHeroBackdrop() || !isPlatformBrowser(this.platformId)) return;
    const img = event.target as HTMLImageElement | null;
    if (img) {
      this.revealInitialBackdrop(img);
    }
  }

  private revealInitialBackdrop(img: HTMLImageElement): void {
    if (this.hasHeroBackdrop() || this.initialBackdropRevealing) return;
    this.initialBackdropRevealing = true;
    const seq = this.backdropLoadSeq;

    const show = () => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          this.initialBackdropRevealing = false;
          const url = this.backdropSlotA();
          if (seq !== this.backdropLoadSeq || !url) return;
          this.preloadedBackdrops.add(url);
          this.hasHeroBackdrop.set(true);
          this.prewarmFeaturedPool();
        });
      });
    };

    if (typeof img.decode === 'function') {
      img.decode().then(show, show);
    } else {
      show();
    }
  }

  private prewarmFeaturedPool(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    const pool = this.featuredPool();
    for (const item of pool) {
      if (!item.backdrop_path) continue;
      const url = this.getBackdropUrl(item.backdrop_path);
      if (!url || this.preloadedBackdrops.has(url)) continue;
      const img = new Image();
      img.onload = () => {
        if (typeof img.decode === 'function') {
          img.decode().then(
            () => this.preloadedBackdrops.add(url),
            () => this.preloadedBackdrops.add(url)
          );
        } else {
          this.preloadedBackdrops.add(url);
        }
      };
      img.src = url;
    }
  }

  private transitionHero(item: HeroMediaItem, type: 'movie' | 'tv', nextUrl: string, isFavorite: boolean = false): void {
    const seq = ++this.backdropLoadSeq;
    this.initialBackdropRevealing = false;

    const commitSwap = () => {
      if (seq !== this.backdropLoadSeq) return;

      const isFirst = !this.hasHeroBackdrop();
      const targetSlot: 'A' | 'B' = isFirst
        ? 'A'
        : this.activeBackdropSlot() === 'A'
          ? 'B'
          : 'A';

      if (targetSlot === 'A') {
        this.backdropSlotA.set(nextUrl);
      } else {
        this.backdropSlotB.set(nextUrl);
      }

      this.isHeroLoading.set(false);
      this.animateHeroCopy.set(isPlatformBrowser(this.platformId));
      this.displayedHero.set({ item, type, isFavorite });

      if (isPlatformBrowser(this.platformId)) {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            if (seq !== this.backdropLoadSeq) return;
            this.activeBackdropSlot.set(targetSlot);
            this.hasHeroBackdrop.set(Boolean(nextUrl));
            this.prewarmFeaturedPool();
          });
        });
      } else {
        this.activeBackdropSlot.set(targetSlot);
        this.hasHeroBackdrop.set(false);
      }
    };

    if (!isPlatformBrowser(this.platformId) || !nextUrl || this.preloadedBackdrops.has(nextUrl)) {
      commitSwap();
      return;
    }

    // Show ghost shimmer immediately while fetching an uncached high-res backdrop
    this.isHeroLoading.set(true);

    const img = new Image();
    img.onload = () => {
      const done = () => {
        this.preloadedBackdrops.add(nextUrl);
        commitSwap();
      };
      if (typeof img.decode === 'function') {
        img.decode().then(done, done);
      } else {
        done();
      }
    };
    img.onerror = () => commitSwap();
    img.src = nextUrl;
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.showTrailerModal()) {
      this.closeTrailerModal();
    }
  }

  watchFeaturedTrailer(item: HeroMediaItem, type: 'movie' | 'tv'): void {
    if (this.isLoadingTrailer()) return;

    const cacheKey = `${type}_${item.id}`;
    if (this.trailerKeyCache.has(cacheKey)) {
      const cachedKey = this.trailerKeyCache.get(cacheKey);
      if (cachedKey) {
        this.openTrailerModal(cachedKey, item, type);
      } else {
        this.toastService.info('No trailer available for this title yet.');
      }
      return;
    }

    this.isLoadingTrailer.set(true);
    const details$: Observable<MovieDetails | TvShowDetails> = type === 'movie'
      ? this.mediaService.getMovieDetails(item.id)
      : this.mediaService.getTVShowDetails(item.id);

    details$.pipe(takeUntil(this.destroy$)).subscribe({
      next: (details: MovieDetails | TvShowDetails) => {
        this.isLoadingTrailer.set(false);
        const key = this.pickBestTrailerKey(details?.videos?.results || []);
        this.trailerKeyCache.set(cacheKey, key);
        if (key) {
          this.openTrailerModal(key, item, type);
        } else {
          this.toastService.info('No trailer available for this title yet.');
        }
      },
      error: (err: unknown) => {
        console.error('Error fetching featured trailer:', err);
        this.isLoadingTrailer.set(false);
        this.toastService.error('Could not load trailer right now. Please try again.');
      }
    });
  }

  private pickBestTrailerKey(videos: Video[]): string | null {
    if (!videos.length) return null;
    const ytVideos = videos.filter(v => !v.site || v.site.toLowerCase() === 'youtube');
    const pool = ytVideos.length ? ytVideos : videos;
    const preferred =
      pool.find(v => v.type === 'Trailer' && v.official) ||
      pool.find(v => v.type === 'Trailer') ||
      pool.find(v => v.type === 'Teaser') ||
      pool[0];
    return preferred?.key || null;
  }

  private openTrailerModal(key: string, item: HeroMediaItem, type: 'movie' | 'tv'): void {
    const url = `https://www.youtube.com/embed/${key}?autoplay=1`;
    this.trailerEmbedUrl.set(this.sanitizer.bypassSecurityTrustResourceUrl(url));
    this.trailerMedia.set({ item, type });
    this.showTrailerModal.set(true);
    if (this.fireAnalytics) {
      logEvent(this.fireAnalytics, 'play_featured_trailer', {
        media_type: type,
        media_id: item.id,
        video_key: key
      });
    }
  }

  closeTrailerModal(): void {
    this.showTrailerModal.set(false);
    this.trailerEmbedUrl.set(null);
    this.trailerMedia.set(null);
  }

  exploreFromTrailerModal(): void {
    const current = this.trailerMedia();
    this.closeTrailerModal();
    if (current) {
      this.navigateToDetails(current.item, current.type);
    }
  }

  getFeaturedTitle(item: HeroMediaItem): string {
    return 'title' in item ? item.title : item.name;
  }

  getFeaturedDate(item: HeroMediaItem): string {
    return 'release_date' in item ? item.release_date : item.first_air_date;
  }

  getBackdropUrl(path: string | null | undefined): string {
    if (!path) return '';
    const normalized = path.startsWith('/') ? path : `/${path}`;
    return `https://image.tmdb.org/t/p/original${normalized}`;
  }

  // Category configurations
  get movieCategories(): CategoryItem[] {
    return [
      { label: 'Popular', value: 'popular' },
      { label: 'Top Rated', value: 'top_rated' },
      { label: 'Now Playing', value: 'now_playing' },
      { label: 'Upcoming', value: 'upcoming' }
    ];
  }

  get tvShowCategories(): CategoryItem[] {
    return [
      { label: 'Popular', value: 'popular' },
      { label: 'Top Rated', value: 'top_rated' },
      { label: 'On The Air', value: 'on_the_air' },
      { label: 'Airing Today', value: 'airing_today' }
    ];
  }

  // Subject for managing subscriptions
  private destroy$ = new Subject<void>();

  mediaService = inject(MediaService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  historyService = inject(RecommendationHistoryService);


  ngOnInit(): void {
    this.route.queryParams
      .pipe(takeUntil(this.destroy$))
      .subscribe(params => {
        const tabParam = params['tab'];
        if (tabParam && this.novaTabs().includes(tabParam) && tabParam !== this.activeTab()) {
          this.setActiveTab(tabParam);
        } else if (!tabParam && !this.isDiscoverTab()) {
          this.setActiveTab('Movies');
        }
      });

    this.seoService.updateSeoData({
      title: 'Nova Reel - Your Movie Hub',
      description: 'Discover movies and TV shows, get AI-powered recommendations, and manage your watchlist on Nova Reel.',
      url: environment.siteUrl,
      type: 'website'
    });
    this.seoService.setJsonLd({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'Nova Reel',
      url: environment.siteUrl,
      description: 'Your ultimate movie and TV show hub with AI-powered recommendations.',
      potentialAction: {
        '@type': 'SearchAction',
        target: `${environment.siteUrl}/?q={search_term_string}`,
        'query-input': 'required name=search_term_string'
      }
    });

    this.loadMovies('popular');
    this.loadTVShows('popular');

    // Subscribe to recommendation history changes
    this.historyService.history$
      .pipe(takeUntil(this.destroy$))
      .subscribe(history => {
        this.recommendationHistory.set(history);
        this.hasRecentHistory.set(history.length > 0);
      });

    if (this.fireAnalytics) {
      logEvent(this.fireAnalytics, 'landing_page_view');
    }
  }

  ngOnDestroy(): void {
    this.seoService.removeJsonLd();
    this.moviesSub?.unsubscribe();
    this.tvShowsSub?.unsubscribe();
    // Complete the subject to unsubscribe from all subscriptions
    this.destroy$.next();
    this.destroy$.complete();
  }

  /**
   * Handles search events from the search bar component
   * @param query - The search query
   */
  onSearch(query: string): void {
    this.searchQuery.set(query);

    if (!query.trim()) {
      this.showSearchResults.set(false);
      this.searchResults.set([]);
      return;
    }

    // Set search type based on active tab
    const type = this.activeTab() === 'TV Shows' ? 'tv' : 'movie';
    this.searchType.set(type);

    // Clear cache if search query or type changes
    if (query !== this.searchQuery() || type !== this.searchType()) {
      this.searchResultsCache = {};
    }

    const page = this.currentSearchPage();
    const cacheKey = `${type}_${query}_page${page}`;

    // Check if results are in cache
    if (this.searchResultsCache[cacheKey]) {
      console.log(`Using cached search results for: ${cacheKey}`);
      this.searchResults.set(this.searchResultsCache[cacheKey]);
      this.showSearchResults.set(true);
      this.isSearching.set(false);
      return;
    }

    // Set isSearching to true before making the API call
    this.isSearching.set(true);
    this.showSearchResults.set(true);

    console.log(`Fetching search results from API for: ${cacheKey}`);

    // If not in cache, fetch from API
    this.mediaService.searchMedia(query, type, page)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (results) => {
          // Store results in cache
          this.searchResultsCache[cacheKey] = results;
          this.searchResults.set(results);
          this.showSearchResults.set(true);
          this.isSearching.set(false);
        },
        error: (err) => {
          console.error('Error searching media:', err);
          this.error.set('Failed to search. Please try again later.');
          this.isSearching.set(false);
        }
      });
  }

  /**
   * Clears the search query and results
   */
  clearSearch(): void {
    this.searchQuery.set('');
    this.searchResults.set([]);
    this.showSearchResults.set(false);
    // Clear the search results cache
    this.searchResultsCache = {};
  }

  /**
   * Navigates to a specific search results page
   * @param page - The page number to navigate to
   */
  goToSearchPage(page: number): void {
    if (page < 1 || page > this.MAX_PAGES) return;
    this.currentSearchPage.set(page);
    this.onSearch(this.searchQuery());
  }

  /**
   * Navigates to the details page for a media item
   * @param media - The media item
   * @param type - The type of media ('movie' or 'tv')
   */
  navigateToDetails(media: HeroMediaItem, type: 'movie' | 'tv'): void {
    const routeType = type === 'tv' ? 'tvshow' : type;
    this.router.navigate(['/details', routeType, media.id]);
  }

  selectFeatured(index: number): void {
    const len = this.featuredPool().length;
    if (!len) return;
    this.featuredIndex.set(((index % len) + len) % len);
  }

  stepFeatured(delta: -1 | 1): void {
    const len = this.featuredPool().length;
    if (len < 2) return;
    this.featuredIndex.set((this.activeFeaturedIndex() + delta + len) % len);
  }

  // Method to handle tab changes
  setActiveTab(tab: string): void {
    this.activeTab.set(tab);
    this.featuredIndex.set(0);

    // If we are currently showing search results, re-run the search with the new tab's type
    if (this.showSearchResults() && this.searchQuery()) {
      this.onSearch(this.searchQuery());
    }

    // Load favorites when the Favorites tab is selected
    if (tab === 'Favorites') {
      this.loadFavorites();
    } else if (tab === 'For You') {
      // Clear natural language query for favorites-based recommendations
      this.naturalLanguageQuery.set('');
      this.loadAiRecommendations(false, false, true, 'For You'); // Don't force refresh, don't use natural language, target For You tab
    } else if (tab === 'Smart Recommendations') {
      // Smart Recommendations tab doesn't auto-load - it's user-driven
      // Just ensure we have a clean state if switching from another tab
      if (!this.naturalLanguageQuery().trim()) {
        this.smartRecommendations.set([]);
        this.smartRecommendationReasoning.set(null);
      }
    }
  }

  /**
   * Loads AI-powered personalized recommendations for the current user
   * This method fetches recommendations generated by the Genkit AI system
   * based on the user's favorite movies and TV shows, or natural language queries.
   * The recommendations include a mix of movies and TV shows that the user might enjoy.
   *
   * @param forceRefresh - Whether to force a refresh of the cache (default: false)
   * @param useNaturalLanguage - Whether to use natural language query (default: true for Smart Recommendations tab)
   * @param preserveQuery - Whether to preserve the existing natural language query (default: true)
   * @param targetTab - The target tab for which to load recommendations (default: current active tab)
   */
  loadAiRecommendations(forceRefresh: boolean = false, useNaturalLanguage: boolean = true, preserveQuery: boolean = true, targetTab?: string): void {
    // Capture the target tab at the start to avoid race conditions
    const tabForRecommendations = targetTab || this.activeTab();
    const loadingSignal = tabForRecommendations === 'For You' ? this.isLoadingForYou : this.isLoadingSmartRecs;

    // Never invoke authenticated Firebase/AI flows during SSR or before client Auth finishes restoring
    if (!isPlatformBrowser(this.platformId) || this.authService.isLoading()) {
      if (tabForRecommendations === 'For You') {
        this.pendingAuthTab = 'For You';
        loadingSignal.set(true);
      }
      return;
    }

    // For You: retain cached picks on screen and refresh in the background instead of replacing with a skeleton
    if (tabForRecommendations === 'For You' && this.forYouRecommendations().length > 0) {
      this.error.set(null);
      if (forceRefresh) {
        this.mediaService.refreshForYouInBackground(this.forYouRecommendations(), 5);
      }
      return;
    }

    if (!this.authService.isAuthenticated()) {
      loadingSignal.set(false);
      this.error.set('You must be logged in to get personalized recommendations.');
      return;
    }

    let subscribing = true;
    let emittedSync = false;
    this.error.set(null);

    // Determine which natural language query to use
    let queryToUse: string | undefined = undefined;

    if (useNaturalLanguage && tabForRecommendations !== 'For You') {
      const currentQuery = this.naturalLanguageQuery().trim();
      if (currentQuery && preserveQuery) {
        // Use the existing query if we're preserving it and it exists
        queryToUse = currentQuery;
      } else if (currentQuery) {
        // Use current query if not explicitly preserving but one exists
        queryToUse = currentQuery;
      }
    }

    const naturalLanguageQuery = queryToUse || undefined;

    this.mediaService.getAiRecommendations(forceRefresh, 5, naturalLanguageQuery)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (data) => {
          if (subscribing) {
            emittedSync = true;
          }
          // Set the appropriate properties based on the target tab (captured at start)
          if (tabForRecommendations === 'For You') {
            this.forYouRecommendations.set(data.recommendations);
            this.forYouRecommendationReasoning.set(data.reasoning ?? null);
          } else if (tabForRecommendations === 'Smart Recommendations') {
            this.smartRecommendations.set(data.recommendations);
            this.smartRecommendationReasoning.set(data.reasoning ?? null);
          }

          loadingSignal.set(false);

          // Save to history if this was a natural language query with results
          if (naturalLanguageQuery && data.recommendations.length > 0) {
            this.historyService.saveToHistory(naturalLanguageQuery, data.recommendations, data.reasoning);
          }
        },
        error: (err) => {
          console.error('Error loading AI recommendations:', err);
          if (err.message?.includes('authenticated')) {
            this.error.set('You must be logged in to get personalized recommendations.');
          } else {
            this.error.set('Failed to load recommendations. Please try again later.');
          }
          loadingSignal.set(false);
        }
      });
    subscribing = false;

    if (!emittedSync) {
      loadingSignal.set(true);
    }
  }

  /**
   * Handles natural language query input for AI recommendations
   * @param query - The natural language query from the user
   */
  onNaturalLanguageQuery(query: string): void {
    this.naturalLanguageQuery.set(query);
    this.loadAiRecommendations(true, true, true, 'Smart Recommendations'); // Force refresh with new query for Smart Recommendations tab
  }

  /**
   * Clears the natural language query and clears smart recommendations
   */
  clearNaturalLanguageQuery(): void {
    this.naturalLanguageQuery.set('');
    // Clear the recommendations and reasoning instead of making an API call
    this.smartRecommendations.set([]);
    this.smartRecommendationReasoning.set(null);
  }

  /**
   * Toggles the visibility of the history section within Smart Recommendations
   */
  toggleHistoryView(): void {
    this.showHistory.set(!this.showHistory());
    // Clear selected history entry when toggling history view
    if (!this.showHistory()) {
      this.clearSelectedHistoryEntry();
    }
  }

  /**
   * Loads a specific history entry and displays its recommendations
   * @param entry - The history entry to load
   */
  loadHistoryEntry(entry: RecommendationHistoryEntry): void {
    this.selectedHistoryEntry.set(entry);
    // Don't set smartRecommendations, smartRecommendationReasoning, or naturalLanguageQuery
    // to avoid duplication and unwanted text in textarea
    // The history entry will display its own recommendations in the history view
  }

  /**
   * Clears the selected history entry
   */
  clearSelectedHistoryEntry(): void {
    this.selectedHistoryEntry.set(null);
  }

  // Method to load favorites from Firestore
  loadFavorites(): void {
    // Wait for client-side Firebase Auth restoration instead of calling Firestore during SSR
    if (!isPlatformBrowser(this.platformId) || this.authService.isLoading()) {
      this.pendingAuthTab = 'Favorites';
      if (this.favorites().length === 0) {
        this.isLoadingFavorites.set(true);
      }
      return;
    }

    // Only show skeleton when there are no cached favorites on screen yet
    if (this.favorites().length === 0) {
      this.isLoadingFavorites.set(true);
    }
    this.error.set(null);

    this.mediaService.getFavorites()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (data) => {
          this.favorites.set(data);
          this.isLoadingFavorites.set(false);
        },
        error: (err) => {
          console.error('Error loading favorites:', err);
          this.error.set('Failed to load favorites. Please try again later.');
          this.isLoadingFavorites.set(false);
        }
      });
  }

  // Method to load movies from the API
  loadMovies(list: string, forceRefresh: boolean = false, page?: number): void {
    // If changing categories, reset to page 1 and hero index
    if (list !== this.activeMovieCategory()) {
      this.currentMoviePage.set(1);
      this.featuredIndex.set(0);
    }

    // Use provided page or current page from signal
    const pageToLoad = page || this.currentMoviePage();
    const targetKey = `${list}_page${pageToLoad}`;
    const isSameDataset = this.loadedMovieKey === targetKey && this.movies().length > 0;
    let subscribing = true;
    let emittedSync = false;

    this.error.set(null);
    this.activeMovieCategory.set(list);
    this.moviesSub?.unsubscribe();

    this.moviesSub = this.mediaService.getMovies(list, forceRefresh, pageToLoad)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (data) => {
          const isSyncHit = subscribing;
          if (isSyncHit) {
            emittedSync = true;
          }
          this.loadedMovieKey = targetKey;
          this.movies.set(data as Movie[]);
          this.isLoadingMovies.set(false);
          this.isRefreshingMovies.set(false);

          if (!this.displayedHero() && (!isPlatformBrowser(this.platformId) || isSyncHit)) {
            this.syncInitialHeroIfNeeded();
          }

          // If page was provided, update current page signal
          if (page) {
            this.currentMoviePage.set(page);
          }
        },
        error: (err) => {
          console.error('Error loading movies:', err);
          this.error.set('Failed to load movies. Please try again later.');
          this.isLoadingMovies.set(false);
          this.isRefreshingMovies.set(false);
        }
      });
    subscribing = false;

    if (!emittedSync) {
      if (isSameDataset) {
        this.isRefreshingMovies.set(true);
      } else {
        this.isLoadingMovies.set(true);
      }
    }
  }

  // Method to refresh movies data
  refreshMovies(): void {
    const currentCategory = this.activeMovieCategory();
    this.loadMovies(currentCategory, true, this.currentMoviePage());
  }

  // Method to navigate to a specific movie page
  goToMoviePage(page: number): void {
    if (page < 1 || page > this.MAX_PAGES) return;
    this.currentMoviePage.set(page);
    this.featuredIndex.set(0);
    this.loadMovies(this.activeMovieCategory(), false, page);
    this.scrollToCatalogToolbar();
  }

  // Method to load TV shows from the API
  loadTVShows(list: string, forceRefresh: boolean = false, page?: number): void {
    // If changing categories, reset to page 1 and hero index
    if (list !== this.activeTVShowCategory()) {
      this.currentTVShowPage.set(1);
      this.featuredIndex.set(0);
    }

    // Use provided page or current page from signal
    const pageToLoad = page || this.currentTVShowPage();
    const targetKey = `${list}_page${pageToLoad}`;
    const isSameDataset = this.loadedTVShowKey === targetKey && this.tvShows().length > 0;
    let subscribing = true;
    let emittedSync = false;

    this.error.set(null);
    this.activeTVShowCategory.set(list);
    this.tvShowsSub?.unsubscribe();

    this.tvShowsSub = this.mediaService.getTVShows(list, forceRefresh, pageToLoad)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (data) => {
          const isSyncHit = subscribing;
          if (isSyncHit) {
            emittedSync = true;
          }
          this.loadedTVShowKey = targetKey;
          this.tvShows.set(data as TvShow[]);
          this.isLoadingTVShows.set(false);
          this.isRefreshingTVShows.set(false);

          if (!this.displayedHero() && (!isPlatformBrowser(this.platformId) || isSyncHit)) {
            this.syncInitialHeroIfNeeded();
          }

          // If page was provided, update current page signal
          if (page) {
            this.currentTVShowPage.set(page);
          }
        },
        error: (err) => {
          console.error('Error loading TV shows:', err);
          this.error.set('Failed to load TV shows. Please try again later.');
          this.isLoadingTVShows.set(false);
          this.isRefreshingTVShows.set(false);
        }
      });
    subscribing = false;

    if (!emittedSync) {
      if (isSameDataset) {
        this.isRefreshingTVShows.set(true);
      } else {
        this.isLoadingTVShows.set(true);
      }
    }
  }

  // Method to refresh TV shows data
  refreshTVShows(): void {
    const currentCategory = this.activeTVShowCategory();
    this.loadTVShows(currentCategory, true, this.currentTVShowPage());
  }

  // Method to navigate to a specific TV show page
  goToTVShowPage(page: number): void {
    if (page < 1 || page > this.MAX_PAGES) return;
    this.currentTVShowPage.set(page);
    this.featuredIndex.set(0);
    this.loadTVShows(this.activeTVShowCategory(), false, page);
    this.scrollToCatalogToolbar();
  }

  private scrollToCatalogToolbar(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    const el = this.catalogToolbar()?.nativeElement;
    if (!el) return;
    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' });
  }

  // Method to handle sharing
  onShareMedia(event: { item: HeroMediaItem, type: string }): void {
    const title = 'title' in event.item ? event.item.title : event.item.name;
    const isTv = event.type === 'tv' || event.type === 'tvshow';
    const typeLabel = isTv ? 'TV Show' : 'Movie';
    const routeType = isTv ? 'tvshow' : 'movie';
    const shareUrl = `${window.location.origin}/details/${routeType}/${event.item.id}`;

    const shareData = {
      title: `${title} — Nova Reel`,
      text: `Check out this ${typeLabel}: ${title}`,
      url: shareUrl
    };

    const copyLink = () => {
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(shareUrl)
          .then(() => this.toastService.success(`Copied link for "${title}"`))
          .catch(() => this.toastService.error('Could not copy link to clipboard.'));
      } else {
        this.toastService.info(`Share link: ${shareUrl}`);
      }
    };

    if (navigator.share) {
      navigator.share(shareData).catch((error) => {
        if (error?.name !== 'AbortError') {
          copyLink();
        }
      });
    } else {
      copyLink();
    }
  }

  /**
   * Handles applying new recommendations from the ForYouComponent
   * @param updatedData - Object containing updated recommendations array and new reasoning
   */
  onApplyNewRecommendations(updatedData: { recommendations: AiRecommendation[], reasoning: string }): void {
    // Update the For You recommendations with smooth transition
    this.forYouRecommendations.set(updatedData.recommendations);

    // Update the reasoning if new reasoning is provided
    if (updatedData.reasoning) {
      this.forYouRecommendationReasoning.set(updatedData.reasoning);
      console.log('Applied new recommendations and updated reasoning successfully');
    } else {
      console.log('Applied new recommendations successfully');
    }
  }

}
