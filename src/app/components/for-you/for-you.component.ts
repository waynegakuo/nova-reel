import { Component, Input, Output, EventEmitter, inject, OnInit, OnDestroy } from '@angular/core';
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
export class ForYouComponent implements OnInit, OnDestroy {
  private readonly mediaService = inject(MediaService);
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
  }

  onRefreshRecommendations(): void {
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
    this.destroy$.next();
    this.destroy$.complete();
  }
}
