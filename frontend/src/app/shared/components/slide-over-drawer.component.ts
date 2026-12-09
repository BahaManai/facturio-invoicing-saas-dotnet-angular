import { Component, HostListener, OnDestroy, effect, input, output } from '@angular/core';
import { LucideAngularModule, X } from 'lucide-angular';

@Component({
  selector: 'app-slide-over-drawer',
  imports: [LucideAngularModule],
  template: `
    @if (open()) {
      <div
        class="fixed inset-0 z-50 flex justify-end"
        role="dialog"
        aria-modal="true"
        [attr.aria-label]="title()"
      >
        <!-- Full-viewport backdrop -->
        <div
          class="fixed inset-0 bg-slate-950/45 backdrop-blur-[2px] animate-backdrop-in"
          (click)="closed.emit()"
        ></div>

        <!-- Full-height drawer panel -->
        <div
          class="relative z-10 flex h-dvh w-full flex-col bg-white dark:bg-slate-900 shadow-2xl ring-1 ring-slate-200/80 dark:ring-slate-800 animate-drawer-in"
          [class]="widthClass()"
        >
          <div class="flex items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 px-6 py-5 shrink-0">
            <div class="min-w-0">
              <h2 class="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
                {{ title() }}
              </h2>
              @if (subtitle()) {
                <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{{ subtitle() }}</p>
              }
            </div>
            <button
              type="button"
              (click)="closed.emit()"
              aria-label="Fermer le panneau"
              class="rounded-xl p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
            >
              <lucide-icon [img]="XIcon" class="w-4 h-4" />
            </button>
          </div>

          <div class="flex-1 overflow-y-auto px-6 py-5">
            <ng-content />
          </div>
        </div>
      </div>
    }
  `,
})
export class SlideOverDrawerComponent implements OnDestroy {
  readonly open = input(false);
  readonly title = input.required<string>();
  readonly subtitle = input<string | null>(null);
  readonly size = input<'md' | 'lg'>('md');
  readonly closed = output<void>();

  protected readonly XIcon = X;

  constructor() {
    effect(() => {
      if (typeof document !== 'undefined') {
        document.body.style.overflow = this.open() ? 'hidden' : '';
      }
    });
  }

  ngOnDestroy(): void {
    if (typeof document !== 'undefined') {
      document.body.style.overflow = '';
    }
  }

  protected widthClass(): string {
    return this.size() === 'lg' ? 'max-w-2xl' : 'max-w-lg';
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.open()) {
      this.closed.emit();
    }
  }
}
