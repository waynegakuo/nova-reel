import { Component, EventEmitter, Input, OnDestroy, OnInit, Output, signal, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subject, debounceTime, distinctUntilChanged, takeUntil, tap } from 'rxjs';
import { Analytics, logEvent } from '@angular/fire/analytics';
import { IconComponent } from '../../icon/icon.component';

@Component({
  selector: 'app-search-bar',
  standalone: true,
  imports: [FormsModule, IconComponent],
  templateUrl: './search-bar.component.html',
  styleUrl: './search-bar.component.scss'
})
export class SearchBarComponent implements OnInit, OnDestroy {
  @Input() placeholder: string = 'Search movies or TV shows...';
  @Input() debounceTime: number = 500;

  @Output() search = new EventEmitter<string>();
  @Output() clear = new EventEmitter<void>();

  searchQuery = signal<string>('');
  isSearching = signal<boolean>(false);

  private destroy$ = new Subject<void>();
  private searchQueryChanged$ = new Subject<string>();
  private analytics = inject(Analytics);

  ngOnInit(): void {
    this.searchQueryChanged$
      .pipe(
        takeUntil(this.destroy$),
        debounceTime(this.debounceTime),
        distinctUntilChanged(),
        tap(query => {
          this.isSearching.set(!!query.trim());
        })
      )
      .subscribe(query => {
        this.isSearching.set(false);
        this.search.emit(query);
        if (query.trim()) {
          logEvent(this.analytics, 'search', { search_term: query });
        }
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  onSearchQueryChange(query: string): void {
    this.searchQuery.set(query);
    this.searchQueryChanged$.next(query);
  }

  clearSearch(): void {
    this.searchQuery.set('');
    this.isSearching.set(false);
    this.clear.emit();
    logEvent(this.analytics, 'clear_search');
  }
}
