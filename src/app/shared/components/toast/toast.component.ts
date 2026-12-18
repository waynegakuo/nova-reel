import { Component, inject } from '@angular/core';
import { AsyncPipe } from '@angular/common';
import { Observable } from 'rxjs';
import { ToastService, Toast } from '../../../services/toast/toast.service';
import { IconComponent, IconName } from '../icon/icon.component';

@Component({
  selector: 'app-toast',
  standalone: true,
  imports: [AsyncPipe, IconComponent],
  templateUrl: './toast.component.html',
  styleUrl: './toast.component.scss'
})
export class ToastComponent {
  private readonly toastService = inject(ToastService);

  toasts$: Observable<Toast[]> = this.toastService.toasts$;

  onRemoveToast(toastId: string): void {
    this.toastService.removeToast(toastId);
  }

  getToastIconName(type: Toast['type']): IconName {
    switch (type) {
      case 'success':
        return 'check';
      case 'error':
      case 'warning':
        return 'alert-circle';
      default:
        return 'info';
    }
  }
}
