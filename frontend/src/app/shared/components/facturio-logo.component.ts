import { Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-facturio-logo',
  template: `
    <span class="inline-flex items-center gap-2.5 select-none">
      <span
        class="inline-flex items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-indigo-600 to-blue-700 shadow-sm ring-1 ring-white/15 shrink-0"
        [class]="boxClass()"
      >
        <svg viewBox="0 0 28 28" fill="none" [class]="svgClass()" aria-hidden="true">
          <path
            d="M7.5 4.75h8.25L20.5 9.5v12.75a1.5 1.5 0 0 1-1.5 1.5H7.5a1.5 1.5 0 0 1-1.5-1.5V6.25a1.5 1.5 0 0 1 1.5-1.5Z"
            stroke="white"
            stroke-width="1.85"
            stroke-linejoin="round"
          />
          <path
            d="M15.25 5v4.25h4.5"
            stroke="white"
            stroke-opacity="0.7"
            stroke-width="1.6"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <path
            d="M10 15.8l2.2 2.2 4.5-5"
            stroke="#34d399"
            stroke-width="2.1"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </span>
      @if (showWordmark()) {
        <span class="flex flex-col leading-none">
          <span
            class="font-display font-bold tracking-tight"
            [class]="wordmarkClass()"
          >
            Facturio
          </span>
          @if (subtitle()) {
            <span
              class="mt-0.5 text-[10px] font-medium tracking-wide uppercase"
              [class]="theme() === 'dark' ? 'text-slate-400' : 'text-slate-500'"
            >
              {{ subtitle() }}
            </span>
          }
        </span>
      }
    </span>
  `,
})
export class FacturioLogoComponent {
  readonly size = input<'sm' | 'md' | 'lg'>('md');
  readonly theme = input<'dark' | 'light'>('dark');
  readonly showWordmark = input(true);
  readonly subtitle = input<string | null>(null);

  protected readonly boxClass = computed(() => {
    switch (this.size()) {
      case 'sm':
        return 'h-8 w-8 rounded-lg';
      case 'lg':
        return 'h-11 w-11 rounded-2xl';
      default:
        return 'h-9 w-9 rounded-xl';
    }
  });

  protected readonly svgClass = computed(() => {
    switch (this.size()) {
      case 'sm':
        return 'h-5 w-5';
      case 'lg':
        return 'h-7 w-7';
      default:
        return 'h-5 w-5';
    }
  });

  protected readonly wordmarkClass = computed(() => {
    const color = this.theme() === 'dark' ? 'text-white' : 'text-slate-900 dark:text-white';
    switch (this.size()) {
      case 'sm':
        return `text-base ${color}`;
      case 'lg':
        return `text-2xl ${color}`;
      default:
        return `text-lg ${color}`;
    }
  });
}
