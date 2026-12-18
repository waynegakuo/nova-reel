import { Component, ElementRef, HostListener, Input, OnDestroy, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { AuthService } from '../../../services/auth/auth.service';
import { IconComponent } from '../icon/icon.component';

@Component({
  selector: 'app-user-auth',
  standalone: true,
  imports: [IconComponent],
  templateUrl: './user-auth.component.html',
  styleUrl: './user-auth.component.scss'
})
export class UserAuthComponent implements OnDestroy {
  @Input() overHero = false;

  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly elementRef = inject(ElementRef);
  private readonly destroy$ = new Subject<void>();

  isLoading = signal<boolean>(false);
  showDropdown = signal<boolean>(false);
  error = signal<string | null>(null);

  isAuthenticated = computed(() => this.authService.isAuthenticated());
  isAuthLoading = computed(() => this.authService.isLoading());

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.showDropdown() && !this.elementRef.nativeElement.contains(event.target)) {
      this.showDropdown.set(false);
    }
  }

  signInWithGoogle(): void {
    this.isLoading.set(true);
    this.error.set(null);

    this.authService.signInWithGoogle()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.isLoading.set(false);
        },
        error: (err) => {
          console.error('Google sign-in error:', err);
          this.error.set('Failed to sign in with Google. Please try again.');
          this.isLoading.set(false);
        }
      });
  }

  signOut(): void {
    this.isLoading.set(true);
    this.error.set(null);
    this.showDropdown.set(false);

    this.authService.signOut()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.isLoading.set(false);
        },
        error: (err) => {
          console.error('Sign out error:', err);
          this.error.set('Failed to sign out. Please try again.');
          this.isLoading.set(false);
        }
      });
  }

  toggleDropdown(): void {
    this.showDropdown.update(value => !value);
  }

  closeDropdown(): void {
    this.showDropdown.set(false);
  }

  getUserDisplayName(): string {
    return this.authService.getUserDisplayName() || 'User';
  }

  getUserPhotoUrl(): string {
    return this.authService.getUserPhotoUrl() || '/assets/images/no-profile.png';
  }

  getUserEmail(): string | null {
    return this.authService.getUserEmail();
  }

  navigateToTriviaHistory(): void {
    this.closeDropdown();
    this.router.navigate(['/trivia-history']);
  }

  navigateToWatchlist(): void {
    this.closeDropdown();
    this.router.navigate(['/watchlist']);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
