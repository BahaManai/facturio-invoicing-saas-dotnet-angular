import { Component, inject, input } from '@angular/core';
import { LucideAngularModule, Moon, Sun } from 'lucide-angular';
import { ThemeService } from '../../core/services/theme.service';

@Component({
  selector: 'app-theme-toggle',
  imports: [LucideAngularModule],
  template: `
    <button
      type="button"
      (click)="themeService.toggle()"
      [attr.aria-label]="themeService.isDark() ? 'Passer en mode clair' : 'Passer en mode sombre'"
      [title]="themeService.isDark() ? 'Mode clair' : 'Mode sombre'"
      class="inline-flex h-9 w-9 items-center justify-center rounded-xl border transition-all active:scale-95 cursor-pointer"
      [class]="
        variant() === 'dark-surface'
          ? 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800/80 dark:text-amber-300 dark:hover:bg-slate-800'
      "
    >
      <lucide-icon [img]="themeService.isDark() ? SunIcon : MoonIcon" class="w-4 h-4" />
    </button>
  `,
})
export class ThemeToggleComponent {
  protected readonly themeService = inject(ThemeService);

  readonly variant = input<'default' | 'dark-surface'>('default');

  protected readonly SunIcon = Sun;
  protected readonly MoonIcon = Moon;
}
