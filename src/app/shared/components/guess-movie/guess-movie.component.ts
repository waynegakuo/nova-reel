import { Component, inject, signal } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { LoadingMessagesService } from '../../../services/loading-messages/loading-messages.service';
import { MediaService } from '../../../services/media/media.service';
import { Analytics, logEvent } from '@angular/fire/analytics';
import { IconComponent } from '../icon/icon.component';

@Component({
  selector: 'app-guess-movie',
  standalone: true,
  imports: [FormsModule, IconComponent],
  templateUrl: './guess-movie.component.html',
  styleUrls: ['./guess-movie.component.scss']
})
export class GuessMovieComponent {
  private http = inject(HttpClient);
  public loadingMessagesService = inject(LoadingMessagesService);
  private mediaService = inject(MediaService);
  private analytics = inject(Analytics);

  // Signals for reactive state management
  isLoading = signal<boolean>(false);
  error = signal<string | null>(null);
  selectedFile = signal<File | null>(null);
  imagePreview = signal<string | null>(null);
  guessResult = signal<any | null>(null);

  // File input validation
  maxFileSize = 5 * 1024 * 1024; // 5MB
  allowedFileTypes = ['image/jpeg', 'image/png', 'image/webp'];

  /**
   * Handles file selection from the file input
   */
  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;

    if (!input.files || input.files.length === 0) {
      this.resetState();
      return;
    }

    const file = input.files[0];

    // Validate file type
    if (!this.allowedFileTypes.includes(file.type)) {
      this.error.set('Please select a valid image file (JPEG, PNG, or WebP)');
      logEvent(this.analytics, 'guess_movie_invalid_file_type', { file_type: file.type });
      this.resetFileInput();
      return;
    }

    // Validate file size
    if (file.size > this.maxFileSize) {
      this.error.set(`File size exceeds the maximum limit of ${this.maxFileSize / (1024 * 1024)}MB`);
      logEvent(this.analytics, 'guess_movie_file_size_exceeded', { file_size: file.size });
      this.resetFileInput();
      return;
    }

    // Clear any previous errors
    this.error.set(null);
    this.selectedFile.set(file);
    logEvent(this.analytics, 'guess_movie_file_selected', { file_type: file.type, file_size: file.size });

    // Create image preview
    const reader = new FileReader();
    reader.onload = () => {
      this.imagePreview.set(reader.result as string);
    };
    reader.readAsDataURL(file);
  }

  /**
   * Submits the image to the AI for movie/show identification
   */
  submitImage(): void {
    if (!this.selectedFile()) {
      this.error.set('Please select an image first');
      return;
    }

    this.isLoading.set(true);
    this.error.set(null);
    this.guessResult.set(null);
    logEvent(this.analytics, 'guess_movie_submit');

    // Convert the file to base64
    const reader = new FileReader();
    reader.readAsDataURL(this.selectedFile()!);
    reader.onload = () => {
      try {
        // Extract the base64 data from the data URL
        const base64Data = (reader.result as string).split(',')[1];

        // Use MediaService to analyze the image
        this.mediaService.getGuessMovieResult(
          base64Data,
          this.selectedFile()!.type
        ).subscribe({
          next: (result) => {
            this.isLoading.set(false);
            this.guessResult.set(result);
            logEvent(this.analytics, 'guess_movie_success', { result });
          },
          error: (error) => {
            this.isLoading.set(false);
            this.error.set(`Failed to analyze the image: ${error.message}`);
            console.error('Error analyzing image:', error);
            logEvent(this.analytics, 'guess_movie_error', { error: error.message });
          }
        });
      } catch (err: any) {
        this.isLoading.set(false);
        this.error.set(`Error processing image: ${err.message}`);
        console.error('Error processing image:', err);
        logEvent(this.analytics, 'guess_movie_processing_error', { error: err.message });
      }
    };

    reader.onerror = (err) => {
      this.isLoading.set(false);
      this.error.set('Failed to read the image file.');
      console.error('Error reading file:', err);
      logEvent(this.analytics, 'guess_movie_read_file_error');
    };
  }

  /**
   * Resets the component state to start over
   */
  resetState(): void {
    this.selectedFile.set(null);
    this.imagePreview.set(null);
    this.guessResult.set(null);
    this.error.set(null);
    this.resetFileInput();
    logEvent(this.analytics, 'guess_movie_reset');
  }

  /**
   * Resets the file input element
   */
  private resetFileInput(): void {
    // Reset the file input element
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    if (fileInput) {
      fileInput.value = '';
    }
    this.selectedFile.set(null);
    this.imagePreview.set(null);
  }
}
