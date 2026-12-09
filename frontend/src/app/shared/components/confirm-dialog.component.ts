import { Component, HostListener, inject } from '@angular/core';
import { AlertTriangle, LucideAngularModule, ShieldAlert, X } from 'lucide-angular';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';

@Component({
  selector: 'app-confirm-dialog',
  imports: [LucideAngularModule],
  template: `
    @if (dialog.pending(); as req) {
      <div
        class="fixed inset-0 z-[60] flex items-center justify-center p-4"
        role="alertdialog"
        aria-modal="true"
        [attr.aria-label]="req.title"
      >
        <div
          class="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px] animate-backdrop-in"
          (click)="dialog.respond(false)"
        ></div>

        <div
          class="relative z-10 w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 p-6 shadow-2xl ring-1 ring-slate-200/90 dark:ring-slate-700/80 animate-modal-pop space-y-5"
        >
          <div class="flex items-start gap-4">
            <div
              class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ring-1"
              [class]="iconContainerClass(req.variant)"
            >
              <lucide-icon
                [img]="req.variant === 'danger' ? ShieldAlertIcon : AlertTriangleIcon"
                class="w-5 h-5"
              />
            </div>
            <div class="min-w-0 flex-1 pt-0.5">
              <h2 class="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                {{ req.title }}
              </h2>
              <p class="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {{ req.message }}
              </p>
            </div>
            <button
              type="button"
              (click)="dialog.respond(false)"
              aria-label="Fermer"
              class="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              <lucide-icon [img]="XIcon" class="w-4 h-4" />
            </button>
          </div>

          <div class="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              (click)="dialog.respond(false)"
              class="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              {{ req.cancelLabel }}
            </button>
            <button
              type="button"
              (click)="dialog.respond(true)"
              class="rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-xs active:scale-[0.98] transition-all cursor-pointer"
              [class]="confirmButtonClass(req.variant)"
            >
              {{ req.confirmLabel }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class ConfirmDialogComponent {
  protected readonly dialog = inject(ConfirmDialogService);

  protected readonly AlertTriangleIcon = AlertTriangle;
  protected readonly ShieldAlertIcon = ShieldAlert;
  protected readonly XIcon = X;

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.dialog.pending()) {
      this.dialog.respond(false);
    }
  }

  protected iconContainerClass(variant: 'danger' | 'warning' | 'primary'): string {
    switch (variant) {
      case 'danger':
        return 'bg-rose-50 text-rose-600 ring-rose-200/80';
      case 'warning':
        return 'bg-amber-50 text-amber-600 ring-amber-200/80';
      default:
        return 'bg-indigo-50 text-indigo-600 ring-indigo-200/80';
    }
  }

  protected confirmButtonClass(variant: 'danger' | 'warning' | 'primary'): string {
    switch (variant) {
      case 'danger':
        return 'bg-rose-600 hover:bg-rose-700';
      case 'warning':
        return 'bg-amber-600 hover:bg-amber-700';
      default:
        return 'bg-indigo-600 hover:bg-indigo-700';
    }
  }
}
