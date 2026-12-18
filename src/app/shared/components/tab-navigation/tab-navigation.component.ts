import {
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  PLATFORM_ID,
  SimpleChanges,
  afterNextRender,
  inject,
  signal,
  viewChild,
  viewChildren
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

export interface TabItem {
  label: string;
  value: string;
  icon?: string;
}

@Component({
  selector: 'app-tab-navigation',
  standalone: true,
  imports: [],
  templateUrl: './tab-navigation.component.html',
  styleUrl: './tab-navigation.component.scss'
})
export class TabNavigationComponent implements OnChanges, OnDestroy {
  @Input() tabs: TabItem[] = [];
  @Input() activeTab: string = '';
  @Output() tabChange = new EventEmitter<string>();

  private readonly platformId = inject(PLATFORM_ID);
  private readonly trackRef = viewChild<ElementRef<HTMLElement>>('tabTrack');
  private readonly tabButtons = viewChildren<ElementRef<HTMLButtonElement>>('tabBtn');

  readonly sliderLeft = signal<number>(0);
  readonly sliderWidth = signal<number>(0);
  readonly sliderReady = signal<boolean>(false);
  readonly sliderAnimated = signal<boolean>(false);

  private resizeObserver?: ResizeObserver;

  constructor() {
    afterNextRender(() => {
      if (!isPlatformBrowser(this.platformId)) return;

      this.measureActiveTab(false);

      const track = this.trackRef()?.nativeElement;
      if (track && typeof ResizeObserver !== 'undefined') {
        this.resizeObserver = new ResizeObserver(() => this.measureActiveTab(false));
        this.resizeObserver.observe(track);
      }

      if (typeof document !== 'undefined' && document.fonts?.ready) {
        document.fonts.ready.then(() => this.measureActiveTab(false));
      }
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if ((changes['activeTab'] || changes['tabs']) && isPlatformBrowser(this.platformId) && this.sliderReady()) {
      requestAnimationFrame(() => this.measureActiveTab(true));
    }
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
  }

  onTabClick(tab: TabItem): void {
    this.tabChange.emit(tab.value);
  }

  private measureActiveTab(animate: boolean): void {
    const buttons = this.tabButtons();
    const activeIndex = this.tabs.findIndex(t => t.value === this.activeTab);
    if (activeIndex < 0 || !buttons[activeIndex]) return;

    const btn = buttons[activeIndex].nativeElement;
    const width = btn.offsetWidth;
    const left = btn.offsetLeft;
    if (width <= 0) return;

    if (animate) {
      this.sliderAnimated.set(true);
    }

    this.sliderLeft.set(left);
    this.sliderWidth.set(width);

    if (!this.sliderReady()) {
      this.sliderReady.set(true);
      // Enable smooth transitions only after the initial resting position is painted
      requestAnimationFrame(() => {
        requestAnimationFrame(() => this.sliderAnimated.set(true));
      });
    }
  }
}
