import { Component, input } from '@angular/core';

let nextCameraMaskId = 0;

/**
 * Exact vector replica of the Nova Reel projector camera icon from nova_reel_logo.svg
 * (dual spinning film reels, camera body, crimson play triangle, flared lens cone, and
 * curved wrapping film strip with smoothly advancing frames and sprocket holes).
 */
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
        [attr.viewBox]="mode() === 'loading' ? '9.15 -1.16 5.10 4.28' : '9.15 -1.16 4.40 4.28'"
        [attr.height]="size()"
        [attr.width]="mode() === 'loading' ? size() * 1.19 : size() * 1.03"
        fill="none">
        <defs>
          <!-- Masks left reel cleanly behind right reel to match original lockup -->
          <mask [attr.id]="reelMaskId">
            <rect x="8.8" y="-1.5" width="5.5" height="5.5" fill="white" />
            <circle cx="11.84" cy="-0.30" r="0.88" fill="black" />
          </mask>

          <!-- Animated curved film strip mask: punches moving frames & sprockets through the exact film silhouette -->
          <mask [attr.id]="filmMaskId">
            <rect x="8.8" y="-1.5" width="6" height="5.5" fill="white" />
            <path class="film-frames" d="M 9.29 1.63 Q 11.01 2.68 12.73 2.38" stroke="black" stroke-width="0.48" stroke-dasharray="0.50 0.16" fill="none" />
            <path class="film-sprockets" d="M 9.29 1.28 Q 11.01 2.34 12.73 2.03" stroke="black" stroke-width="0.095" stroke-dasharray="0.095 0.125" fill="none" />
            <path class="film-sprockets" d="M 9.29 2.00 Q 11.01 3.03 12.73 2.76" stroke="black" stroke-width="0.095" stroke-dasharray="0.095 0.125" fill="none" />
          </mask>
        </defs>

        <!-- Left spinning film reel -->
        <g [attr.mask]="'url(#' + reelMaskId + ')'">
          <g transform="translate(10.27, -0.29)">
            <g class="reel-spin reel-left">
              <g transform="rotate(28) translate(-11.84, 0.30)">
                <path d="M 11.75 -1.07 C 12.02 -1.10 12.30 -0.98 12.45 -0.77 C 12.59 -0.59 12.65 -0.34 12.59 -0.12 C 12.54 0.12 12.36 0.32 12.14 0.41 C 11.96 0.48 11.76 0.49 11.58 0.42 C 11.31 0.33 11.10 0.07 11.07 -0.21 C 11.04 -0.42 11.11 -0.65 11.25 -0.80 C 11.38 -0.95 11.56 -1.05 11.75 -1.07 M 11.17 -0.27 C 11.18 -0.35 11.18 -0.43 11.21 -0.50 C 11.25 -0.65 11.35 -0.77 11.47 -0.86 C 11.48 -0.88 11.50 -0.89 11.48 -0.91 C 11.26 -0.79 11.11 -0.52 11.17 -0.27 M 11.48 -0.81 C 11.42 -0.77 11.38 -0.72 11.34 -0.67 C 11.32 -0.65 11.33 -0.61 11.35 -0.60 C 11.43 -0.55 11.51 -0.52 11.59 -0.47 C 11.52 -0.38 11.53 -0.24 11.59 -0.14 C 11.51 -0.10 11.43 -0.06 11.36 -0.02 C 11.32 -0.00 11.33 0.04 11.35 0.07 C 11.39 0.11 11.43 0.16 11.48 0.19 C 11.51 0.20 11.54 0.20 11.56 0.17 C 11.60 0.10 11.64 0.02 11.68 -0.05 C 11.78 0.00 11.90 0.01 12.00 -0.05 C 12.04 0.02 12.09 0.10 12.13 0.17 C 12.15 0.20 12.18 0.20 12.21 0.19 C 12.26 0.16 12.30 0.11 12.33 0.07 C 12.36 0.04 12.36 -0.00 12.33 -0.02 C 12.25 -0.06 12.17 -0.10 12.09 -0.15 C 12.15 -0.24 12.15 -0.38 12.09 -0.47 C 12.17 -0.51 12.24 -0.55 12.32 -0.59 C 12.35 -0.60 12.36 -0.63 12.35 -0.66 C 12.31 -0.71 12.27 -0.76 12.22 -0.80 C 12.19 -0.82 12.15 -0.83 12.13 -0.80 C 12.09 -0.72 12.04 -0.64 12.00 -0.56 C 11.91 -0.62 11.78 -0.63 11.69 -0.56 C 11.64 -0.64 11.60 -0.72 11.55 -0.79 C 11.54 -0.82 11.50 -0.82 11.48 -0.81 Z" fill="currentColor" fill-rule="nonzero" />
                <path d="M 11.80 -0.49 C 11.88 -0.51 11.97 -0.46 12.00 -0.39 C 12.03 -0.34 12.03 -0.27 12.00 -0.22 C 11.95 -0.13 11.83 -0.11 11.75 -0.15 C 11.68 -0.19 11.64 -0.27 11.66 -0.35 C 11.67 -0.42 11.73 -0.47 11.80 -0.49 M 11.81 -0.42 C 11.75 -0.41 11.71 -0.33 11.74 -0.26 C 11.77 -0.18 11.90 -0.18 11.94 -0.25 C 11.99 -0.33 11.90 -0.45 11.81 -0.42 Z" fill="currentColor" fill-rule="nonzero" />
              </g>
            </g>
          </g>
        </g>

        <!-- Static connector bridge between reels and camera body -->
        <path d="M 10.55 0.42 L 11.35 0.42 L 11.35 0.54 L 10.55 0.54 Z" fill="currentColor" />

        <!-- Right spinning film reel -->
        <g transform="translate(11.84, -0.30)">
          <g class="reel-spin reel-right">
            <g transform="translate(-11.84, 0.30)">
              <path d="M 11.75 -1.07 C 12.02 -1.10 12.30 -0.98 12.45 -0.77 C 12.59 -0.59 12.65 -0.34 12.59 -0.12 C 12.54 0.12 12.36 0.32 12.14 0.41 C 11.96 0.48 11.76 0.49 11.58 0.42 C 11.31 0.33 11.10 0.07 11.07 -0.21 C 11.04 -0.42 11.11 -0.65 11.25 -0.80 C 11.38 -0.95 11.56 -1.05 11.75 -1.07 M 11.17 -0.27 C 11.18 -0.35 11.18 -0.43 11.21 -0.50 C 11.25 -0.65 11.35 -0.77 11.47 -0.86 C 11.48 -0.88 11.50 -0.89 11.48 -0.91 C 11.26 -0.79 11.11 -0.52 11.17 -0.27 M 11.48 -0.81 C 11.42 -0.77 11.38 -0.72 11.34 -0.67 C 11.32 -0.65 11.33 -0.61 11.35 -0.60 C 11.43 -0.55 11.51 -0.52 11.59 -0.47 C 11.52 -0.38 11.53 -0.24 11.59 -0.14 C 11.51 -0.10 11.43 -0.06 11.36 -0.02 C 11.32 -0.00 11.33 0.04 11.35 0.07 C 11.39 0.11 11.43 0.16 11.48 0.19 C 11.51 0.20 11.54 0.20 11.56 0.17 C 11.60 0.10 11.64 0.02 11.68 -0.05 C 11.78 0.00 11.90 0.01 12.00 -0.05 C 12.04 0.02 12.09 0.10 12.13 0.17 C 12.15 0.20 12.18 0.20 12.21 0.19 C 12.26 0.16 12.30 0.11 12.33 0.07 C 12.36 0.04 12.36 -0.00 12.33 -0.02 C 12.25 -0.06 12.17 -0.10 12.09 -0.15 C 12.15 -0.24 12.15 -0.38 12.09 -0.47 C 12.17 -0.51 12.24 -0.55 12.32 -0.59 C 12.35 -0.60 12.36 -0.63 12.35 -0.66 C 12.31 -0.71 12.27 -0.76 12.22 -0.80 C 12.19 -0.82 12.15 -0.83 12.13 -0.80 C 12.09 -0.72 12.04 -0.64 12.00 -0.56 C 11.91 -0.62 11.78 -0.63 11.69 -0.56 C 11.64 -0.64 11.60 -0.72 11.55 -0.79 C 11.54 -0.82 11.50 -0.82 11.48 -0.81 Z" fill="currentColor" fill-rule="nonzero" />
              <path d="M 11.80 -0.49 C 11.88 -0.51 11.97 -0.46 12.00 -0.39 C 12.03 -0.34 12.03 -0.27 12.00 -0.22 C 11.95 -0.13 11.83 -0.11 11.75 -0.15 C 11.68 -0.19 11.64 -0.27 11.66 -0.35 C 11.67 -0.42 11.73 -0.47 11.80 -0.49 M 11.81 -0.42 C 11.75 -0.41 11.71 -0.33 11.74 -0.26 C 11.77 -0.18 11.90 -0.18 11.94 -0.25 C 11.99 -0.33 11.90 -0.45 11.81 -0.42 Z" fill="currentColor" fill-rule="nonzero" />
            </g>
          </g>
        </g>

        <!-- Static camera body, crimson play triangle, and lens details -->
        <g>
          <path d="M 9.63 0.79 C 9.64 0.66 9.74 0.55 9.86 0.53 C 9.91 0.55 9.96 0.57 10.01 0.59 C 9.95 0.59 9.89 0.59 9.83 0.61 C 9.76 0.65 9.70 0.73 9.71 0.82 C 9.72 0.82 9.73 0.82 9.73 0.82 C 9.74 0.75 9.78 0.67 9.85 0.65 C 9.90 0.62 9.96 0.63 10.01 0.63 C 10.59 0.63 11.18 0.63 11.77 0.63 C 11.86 0.63 11.96 0.62 12.05 0.63 C 12.01 0.60 11.96 0.59 11.91 0.59 C 11.98 0.59 12.05 0.57 12.12 0.55 C 12.15 0.58 12.17 0.63 12.17 0.68 C 12.17 1.12 12.17 1.56 12.17 2.00 C 11.75 2.02 11.32 1.94 10.90 1.84 C 11.02 1.84 11.14 1.84 11.26 1.84 C 11.36 1.84 11.44 1.75 11.44 1.65 C 11.44 1.50 11.44 1.35 11.44 1.20 C 11.45 1.08 11.35 0.98 11.24 0.98 C 10.99 0.98 10.75 0.98 10.51 0.98 C 10.41 0.98 10.30 1.06 10.30 1.17 C 10.30 1.33 10.30 1.49 10.30 1.65 C 10.08 1.58 9.86 1.49 9.65 1.38 C 9.64 1.38 9.63 1.37 9.63 1.36 C 9.63 1.17 9.63 0.98 9.63 0.79 M 9.98 0.88 C 9.90 0.89 9.86 0.99 9.91 1.05 C 9.95 1.13 10.08 1.11 10.11 1.03 C 10.14 0.95 10.06 0.86 9.98 0.88 M 11.86 0.88 C 11.81 0.90 11.77 0.94 11.78 0.99 C 11.77 1.05 11.83 1.11 11.89 1.10 C 11.95 1.10 12.00 1.05 12.00 0.99 C 12.00 0.92 11.92 0.86 11.86 0.88 Z" fill="currentColor" fill-rule="nonzero" />
          <path d="M 9.64 2.35 C 9.91 2.48 10.19 2.58 10.48 2.67 C 10.29 2.67 10.11 2.67 9.93 2.67 C 9.77 2.67 9.63 2.52 9.64 2.35 Z" fill="currentColor" fill-rule="nonzero" />
          <path d="M 10.51 0.59 C 10.56 0.57 10.61 0.55 10.66 0.53 C 10.91 0.53 11.16 0.53 11.42 0.53 C 11.50 0.52 11.58 0.58 11.66 0.59 C 11.28 0.59 10.89 0.59 10.51 0.59 Z" fill="currentColor" fill-rule="nonzero" />
          <path d="M 12.64 0.96 C 12.84 0.88 13.04 0.79 13.24 0.70 C 13.24 0.73 13.24 0.77 13.24 0.80 C 13.03 0.89 12.82 0.98 12.61 1.07 C 12.62 1.03 12.59 0.98 12.64 0.96 Z" fill="currentColor" fill-rule="nonzero" />
          <path d="M 12.27 0.81 C 12.32 0.81 12.38 0.81 12.43 0.81 C 12.43 1.14 12.43 1.47 12.43 1.80 C 12.38 1.80 12.32 1.80 12.27 1.80 C 12.27 1.47 12.27 1.14 12.27 0.81 M 12.33 0.86 C 12.33 0.90 12.33 0.94 12.33 0.98 C 12.35 0.98 12.38 0.98 12.40 0.98 C 12.40 0.94 12.40 0.90 12.40 0.86 C 12.38 0.86 12.35 0.86 12.33 0.86 Z" fill="currentColor" fill-rule="nonzero" />
          <path d="M 9.35 1.01 C 9.40 0.95 9.47 0.91 9.54 0.88 C 9.54 1.02 9.54 1.16 9.54 1.30 C 9.47 1.26 9.41 1.21 9.36 1.15 C 9.34 1.11 9.33 1.05 9.35 1.01 M 9.40 1.10 C 9.41 1.09 9.42 1.08 9.43 1.08 C 9.43 1.05 9.43 1.02 9.43 0.99 C 9.38 1.01 9.38 1.06 9.40 1.10 Z" fill="currentColor" fill-rule="nonzero" />
          <path d="M 12.27 1.88 C 12.38 1.88 12.50 1.88 12.62 1.91 C 12.51 1.96 12.39 1.98 12.27 1.99 C 12.27 1.95 12.27 1.92 12.27 1.88 Z" fill="currentColor" fill-rule="nonzero" />
          <path d="M 9.40 1.10 C 9.38 1.06 9.38 1.01 9.43 0.99 C 9.43 1.02 9.43 1.05 9.43 1.08 C 9.42 1.08 9.41 1.09 9.40 1.10 Z" fill="currentColor" opacity="0.52" fill-rule="nonzero" />
          <path d="M 10.84 2.79 C 11.12 2.86 11.41 2.92 11.70 2.95 C 11.96 2.98 12.22 2.99 12.48 2.94 C 12.56 2.92 12.65 2.90 12.72 2.85 C 12.74 2.84 12.76 2.85 12.78 2.86 C 12.82 2.87 12.87 2.87 12.90 2.91 C 12.90 2.94 12.87 2.96 12.85 2.96 C 12.77 2.99 12.68 3.00 12.60 3.01 C 12.32 3.04 12.04 3.03 11.76 3.03 C 11.33 3.02 10.90 3.01 10.47 2.99 C 10.33 2.97 10.18 2.97 10.05 2.92 C 10.01 2.90 10.04 2.86 10.08 2.86 C 10.32 2.80 10.58 2.82 10.83 2.80 C 10.84 2.80 10.84 2.80 10.84 2.79 Z" fill="currentColor" opacity="0.52" fill-rule="nonzero" />
          <path d="M 10.72 1.15 C 10.89 1.24 11.06 1.33 11.23 1.42 C 11.06 1.51 10.89 1.60 10.72 1.70 C 10.71 1.51 10.72 1.33 10.72 1.15 Z" fill="var(--accent-primary, #d61f26)" fill-rule="nonzero" />
        </g>

        <!-- Lens cone + wrapping curved film strip with animated moving frames & sprockets -->
        <g [attr.mask]="'url(#' + filmMaskId + ')'">
          <path d="M 12.52 0.83 C 12.83 0.68 13.14 0.52 13.45 0.37 C 13.45 1.01 13.45 1.65 13.45 2.29 C 13.23 2.16 13.01 2.03 12.78 1.91 C 12.78 2.16 12.78 2.41 12.78 2.66 C 12.77 2.76 12.67 2.82 12.58 2.85 C 12.38 2.91 12.16 2.92 11.95 2.91 C 11.37 2.88 10.80 2.74 10.26 2.54 C 9.99 2.43 9.70 2.34 9.46 2.18 C 9.39 2.14 9.33 2.09 9.29 2.02 C 9.26 1.97 9.27 1.90 9.27 1.84 C 9.27 1.59 9.26 1.34 9.27 1.10 C 9.33 1.25 9.48 1.34 9.61 1.43 C 9.96 1.62 10.34 1.73 10.72 1.85 C 11.11 1.96 11.51 2.04 11.92 2.06 C 12.15 2.06 12.38 2.06 12.60 1.98 C 12.65 1.96 12.71 1.93 12.74 1.89 C 12.67 1.85 12.59 1.81 12.52 1.77 C 12.52 1.45 12.52 1.14 12.52 0.83 M 13.32 0.51 C 13.32 1.05 13.32 1.59 13.32 2.13 C 13.33 2.14 13.35 2.15 13.37 2.16 C 13.37 1.60 13.37 1.04 13.37 0.48 C 13.35 0.50 13.33 0.50 13.32 0.51 M 12.59 0.87 C 12.59 1.02 12.59 1.17 12.60 1.32 C 12.61 1.27 12.61 1.21 12.62 1.15 C 12.83 1.06 13.04 0.97 13.25 0.88 C 13.25 0.77 13.25 0.66 13.25 0.54 C 13.03 0.65 12.81 0.76 12.59 0.87" fill="currentColor" fill-rule="nonzero" />
        </g>

        <!-- Subtle flickering projector beam when actively loading -->
        @if (mode() === 'loading') {
          <path class="projector-beam" d="M 13.52 0.46 L 14.22 0.08 L 14.22 2.52 L 13.52 2.18 Z" fill="currentColor" />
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

    .reel-spin {
      transform-origin: 0 0;
    }

    .is-spinning.is-ambient .reel-spin {
      animation: nrReelSpin 4.8s linear infinite;
    }

    .is-spinning.is-ambient .film-frames,
    .is-spinning.is-ambient .film-sprockets {
      animation: nrFilmAdvance 1.6s linear infinite;
    }

    .is-spinning.is-loading .reel-spin {
      animation: nrReelSpin 1.4s linear infinite;
    }

    .is-spinning.is-loading .film-frames,
    .is-spinning.is-loading .film-sprockets {
      animation: nrFilmAdvance 0.46s linear infinite;
    }

    .is-spinning.is-loading .projector-beam {
      animation: nrBeamFlicker 1.1s ease-in-out infinite;
    }

    .projector-beam {
      opacity: 0.18;
    }

    @keyframes nrReelSpin {
      from {
        transform: rotate(0deg);
      }
      to {
        transform: rotate(360deg);
      }
    }

    @keyframes nrFilmAdvance {
      from {
        stroke-dashoffset: 0;
      }
      to {
        stroke-dashoffset: -0.66;
      }
    }

    @keyframes nrBeamFlicker {
      0%, 100% {
        opacity: 0.08;
      }
      50% {
        opacity: 0.32;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .is-spinning .reel-spin,
      .is-spinning .film-frames,
      .is-spinning .film-sprockets,
      .is-spinning .projector-beam {
        animation: none;
      }
    }
  `]
})
export class ReelCameraComponent {
  size = input<number>(22);
  mode = input<'ambient' | 'loading'>('loading');
  spinning = input<boolean>(true);
  private readonly uid = ++nextCameraMaskId;
  readonly reelMaskId = `nr-reel-mask-${this.uid}`;
  readonly filmMaskId = `nr-film-mask-${this.uid}`;
}
