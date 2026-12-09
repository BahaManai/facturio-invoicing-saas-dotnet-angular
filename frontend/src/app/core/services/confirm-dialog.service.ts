import { Injectable, signal } from '@angular/core';

export interface ConfirmDialogOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'primary';
}

interface PendingConfirmation extends Required<ConfirmDialogOptions> {
  resolve: (confirmed: boolean) => void;
}

@Injectable({ providedIn: 'root' })
export class ConfirmDialogService {
  private readonly _pending = signal<PendingConfirmation | null>(null);

  readonly pending = this._pending.asReadonly();

  confirm(options: ConfirmDialogOptions): Promise<boolean> {
    // Cancel any previous pending confirmation safely
    const previous = this._pending();
    if (previous) {
      previous.resolve(false);
    }

    return new Promise<boolean>((resolve) => {
      this._pending.set({
        title: options.title,
        message: options.message,
        confirmLabel: options.confirmLabel ?? 'Confirmer',
        cancelLabel: options.cancelLabel ?? 'Annuler',
        variant: options.variant ?? 'danger',
        resolve,
      });
    });
  }

  respond(confirmed: boolean): void {
    const current = this._pending();
    if (!current) return;
    this._pending.set(null);
    current.resolve(confirmed);
  }
}
