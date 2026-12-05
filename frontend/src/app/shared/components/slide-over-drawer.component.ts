import { Component, HostListener, input, output } from '@angular/core';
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
        <!-- Backdrop -->
        <div
          class="fixed inset-0 bg-slate-900/35 backdrop-blur-[2px] animate-backdrop-in"
          (click)="closed.emit()"
        ></div>

        <!-- Drawer panel -->
        <div
          class="relative z-10 flex h-full w-full flex-col bg-white shadow-2xl ring-1 ring-slate-200/80 animate-drawer-in"
          [class]="widthClass()"
        >
          <div class="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
            <div class="min-w-0">
              <h2 class="text-lg font-bold tracking-tight text-slate-900">{{ title() }}</h2>
              @if (subtitle()) {
                <p class="mt-0.5 text-xs text-slate-500">{{ subtitle() }}</p>
              }
            </div>
            <button
              type="button"
              (click)="closed.emit()"
              aria-label="Fermer le panneau"
              class="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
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
export class SlideOverDrawerComponent {
  readonly open = input(false);
  readonly title = input.required<string>();
  readonly subtitle = input<string | null>(null);
  readonly size = input<'md' | 'lg'>('md');
  readonly closed = output<void>();

  protected readonly XIcon = X;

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
