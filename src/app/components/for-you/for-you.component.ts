import { Component, Input, Output, EventEmitter, inject, OnInit, OnChanges, SimpleChanges, OnDestroy, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Subject, takeUntil } from 'rxjs';
import { Analytics, logEvent } from '@angular/fire/analytics';
import { MediaCardComponent } from '../../shared/components/media-card/media-card.component';
import { MediaGridSkeletonComponent } from '../../shared/components/skeleton/media-grid-skeleton.component';
import { TruncatedTextComponent } from '../../shared/components/truncated-text/truncated-text.component';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { ReelCameraComponent } from '../../shared/components/reel-camera/reel-camera.component';
import { AiRecommendation } from '../../models/ai-recommendations.model';
import { MediaService } from '../../services/media/media.service';

@Component({
  selector: 'app-for-you',
  standalone: true,
  imports: [MediaCardComponent, MediaGridSkeletonComponent, TruncatedTextComponent, IconComponent, ReelCameraComponent],
  templateUrl: './for-you.component.html',
  styleUrl: './for-you.component.scss'
})
export class ForYouComponent implements OnInit, OnChanges, OnDestroy {
  private readonly mediaService = inject(MediaService);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroy$ = new Subject<void>();
  private readonly analytics = inject(Analytics);

  @Input() forYouRecommendations: AiRecommendation[] = [];
  @Input() forYouRecommendationReasoning: string | null = null;
  @Input() isLoading: boolean = false;
  @Input() error: string | null = null;

  @Output() loadAiRecommendations = new EventEmitter<boolean>();
  @Output() shareMedia = new EventEmitter<any>();
  @Output() applyNewRecommendations = new EventEmitter<{ recommendations: AiRecommendation[]; reasoning: string }>();

  showNewRecommendationsButton = false;
  newRecommendationsCount = 0;
  isBackgroundRefreshing = false;
  loadingPhase: 'idle' | 'cache' | 'generating' = 'cache';

  private autoRefreshTimer: ReturnType<typeof setTimeout> | null = null;
  private hasScheduledAutoRefresh = false;

  ngOnInit(): void {
    // Restore any pending background picks discovered while away from this tab
    const pending = this.mediaService.getPendingNewRecommendations();
    if (pending.length > 0 && this.forYouRecommendations.length > 0) {
      const uniqueCount = pending.filter(
        newRec => !this.forYouRecommendations.some(cur => cur.tmdbId === newRec.tmdbId)
      ).length;
      if (uniqueCount > 0) {
        this.newRecommendationsCount = uniqueCount;
        this.showNewRecommendationsButton = true;
      }
    }

    this.mediaService.newRecommendationsAvailable
      .pipe(takeUntil(this.destroy$))
      .subscribe(newRecommendations => {
        this.newRecommendationsCount = newRecommendations.length;
        this.showNewRecommendationsButton = true;
      });

    this.mediaService.isRefreshingForYou
      .pipe(takeUntil(this.destroy$))
      .subscribe(refreshing => {
        this.isBackgroundRefreshing = refreshing;
      });

    this.mediaService.forYouLoadingPhase
      .pipe(takeUntil(this.destroy$))
      .subscribe(phase => {
        this.loadingPhase = phase;
      });

    this.scheduleBackgroundRefreshIfCached();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['forYouRecommendations'] || changes['isLoading']) {
      this.scheduleBackgroundRefreshIfCached();
    }
  }

  private scheduleBackgroundRefreshIfCached(): void {
    if (
      !isPlatformBrowser(this.platformId) ||
      this.hasScheduledAutoRefresh ||
      this.isLoading ||
      this.forYouRecommendations.length === 0 ||
      this.showNewRecommendationsButton ||
      this.mediaService.wasForYouJustFetched()
    ) {
      return;
    }

    this.hasScheduledAutoRefresh = true;
    this.autoRefreshTimer = setTimeout(() => {
      this.autoRefreshTimer = null;
      if (this.forYouRecommendations.length > 0 && !this.isLoading && !this.isBackgroundRefreshing) {
        this.mediaService.refreshForYouInBackground(this.forYouRecommendations, 5);
      }
    }, 1000);
  }

  onRefreshRecommendations(): void {
    if (this.autoRefreshTimer) {
      clearTimeout(this.autoRefreshTimer);
      this.autoRefreshTimer = null;
    }
    if (this.forYouRecommendations.length > 0) {
      this.mediaService.refreshForYouInBackground(this.forYouRecommendations, 5);
    } else {
      this.loadAiRecommendations.emit(true);
    }
    logEvent(this.analytics, 'refresh_for_you_recommendations');
  }

  onShareMedia(event: any): void {
    this.shareMedia.emit(event);
    logEvent(this.analytics, 'share_for_you_recommendation', { media_type: event.type, media_id: event.item.id });
  }

  onApplyNewRecommendations(): void {
    const updatedData = this.mediaService.applyNewRecommendations(this.forYouRecommendations);
    this.applyNewRecommendations.emit(updatedData);
    logEvent(this.analytics, 'apply_new_for_you_recommendations', { count: this.newRecommendationsCount });
    this.showNewRecommendationsButton = false;
    this.newRecommendationsCount = 0;
  }

  ngOnDestroy(): void {
    if (this.autoRefreshTimer) {
      clearTimeout(this.autoRefreshTimer);
      this.autoRefreshTimer = null;
    }
    this.destroy$.next();
    this.destroy$.complete();
  }
}
