import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NavbarComponent } from './shared/components/navbar/navbar.component';
import { FooterComponent } from './shared/components/footer/footer.component';
import { ToastComponent } from './shared/components/toast/toast.component';
import { ThemeService } from './services/theme/theme.service';

@Component({
  selector: 'app-root',
  imports: [NavbarComponent, FooterComponent, ToastComponent, RouterOutlet],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
  standalone: true,
})
export class AppComponent {
  // Initialize persisted dark/light theme on bootstrap
  private readonly themeService = inject(ThemeService);
}
