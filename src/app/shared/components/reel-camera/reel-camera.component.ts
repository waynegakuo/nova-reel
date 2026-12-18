import { Component, input } from '@angular/core';

@Component({
  selector: 'app-reel-camera',
  standalone: true,
  template: `
    <span
      class="reel-camera"
      [class.is-loading]="mode() === 'loading'"
      [class.is-ambient]="mode() === 'ambient'"
      [class.is-spinning]="spinning()"
      [style.height.px]="size()"
      aria-hidden="true">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 36 28"
        [attr.height]="size()"
        [attr.width]="size() * 1.28"
        fill="none">
        <!-- Left spinning film reel -->
        <g class="reel reel-left">
          <circle cx="10" cy="8.2" r="4.8" stroke="currentColor" stroke-width="1.65" />
          <line x1="10" y1="3.8" x2="10" y2="8.2" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" />
          <line x1="10" y1="8.2" x2="13.8" y2="10.4" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" />
          <line x1="10" y1="8.2" x2="6.2" y2="10.4" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" />
          <circle cx="10" cy="8.2" r="1.45" fill="currentColor" />
        </g>

        <!-- Right spinning film reel (slight phase offset for natural motion) -->
        <g class="reel reel-right">
          <circle cx="20.4" cy="8.2" r="4.8" stroke="currentColor" stroke-width="1.65" />
          <line x1="20.4" y1="12.6" x2="20.4" y2="8.2" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" />
          <line x1="20.4" y1="8.2" x2="24.2" y2="6" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" />
          <line x1="20.4" y1="8.2" x2="16.6" y2="6" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" />
          <circle cx="20.4" cy="8.2" r="1.45" fill="currentColor" />
        </g>

        <!-- Camera / projector body -->
        <rect x="4.5" y="14" width="21" height="11.5" rx="2.6" fill="currentColor" />

        <!-- Signature Nova Reel crimson play badge -->
        <rect x="10.5" y="16.4" width="9" height="6.7" rx="1.7" fill="var(--accent-primary, #d61f26)" />
        <polygon points="14,18.1 14,21.4 16.9,19.75" fill="#ffffff" />

        <!-- Flared lens cone -->
        <path d="M25.2 17.2 L30.2 14.8 L30.2 24.7 L25.2 22.3 Z" fill="currentColor" />

        <!-- Subtle projector light beam when actively working -->
        @if (mode() === 'loading') {
          <path class="projector-beam" d="M30.9 15 L35.6 12.2 L35.6 27.3 L30.9 24.5 Z" fill="currentColor" />
        }
      </svg>
    </span>
  `,
  styles: [`
    :host {
      display: inline-flex;
      align-items: center;
      flex-shrink: 0;
    }

    .reel-camera {
      display: inline-flex;
      align-items: center;
      line-height: 0;
      color: inherit;
    }

    svg {
      display: block;
      overflow: visible;
    }

    .reel {
      transform-box: fill-box;
      transform-origin: center;
    }

    .is-spinning.is-ambient .reel {
      animation: nrReelSpin 4.8s linear infinite;
    }

    .is-spinning.is-loading .reel {
      animation: nrReelSpin 1.35s linear infinite;
    }

    .is-spinning.is-loading .projector-beam {
      animation: nrBeamFlicker 1.1s ease-in-out infinite;
    }

    .projector-beam {
      opacity: 0.2;
    }

    @keyframes nrReelSpin {
      from {
        transform: rotate(0deg);
      }
      to {
        transform: rotate(360deg);
      }
    }

    @keyframes nrBeamFlicker {
      0%, 100% {
        opacity: 0.1;
      }
      50% {
        opacity: 0.34;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .is-spinning .reel,
      .is-spinning .projector-beam {
        animation: none;
      }
    }
  `]
})
export class ReelCameraComponent {
  size = input<number>(20);
  mode = input<'ambient' | 'loading'>('loading');
  spinning = input<boolean>(true);
}
