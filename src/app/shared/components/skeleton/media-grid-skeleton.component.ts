import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-media-grid-skeleton',
  standalone: true,
  template: `
    <div class="media-grid-skeleton" role="status" aria-busy="true">
      <span class="sr-only">{{ ariaLabel }}</span>
      @for (item of items; track $index) {
        <div class="poster-card-skeleton" aria-hidden="true">
          <div class="skeleton poster-box"></div>
          <div class="meta-box">
            <div class="skeleton skeleton-line title-line"></div>
            <div class="sub-row">
              <div class="skeleton skeleton-line sub-left"></div>
              <div class="skeleton skeleton-line sub-right"></div>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .media-grid-skeleton {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(175px, 1fr));
      gap: 1.5rem 1.15rem;
    }

    @media (max-width: 768px) {
      .media-grid-skeleton {
        grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
        gap: 1.15rem 0.85rem;
      }
    }

    @media (max-width: 480px) {
      .media-grid-skeleton {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 1rem 0.75rem;
      }
    }

    .poster-card-skeleton {
      display: flex;
      flex-direction: column;
      gap: 0.55rem;
    }

    .poster-box {
      width: 100%;
      aspect-ratio: 2 / 3;
      border-radius: var(--radius-md);
    }

    .meta-box {
      display: flex;
      flex-direction: column;
      gap: 0.4rem;
      padding: 0 0.1rem;
    }

    .title-line {
      height: 15px;
      width: 82%;
    }

    .sub-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
    }

    .sub-left {
      height: 12px;
      width: 48%;
    }

    .sub-right {
      height: 12px;
      width: 24%;
    }
  `]
})
export class MediaGridSkeletonComponent {
  @Input() count = 12;
  @Input() ariaLabel = 'Loading titles';

  get items(): number[] {
    return Array.from({ length: this.count }, (_, i) => i);
  }
}
