import { Component, OnDestroy, computed, effect, input, signal } from '@angular/core';
import { formatMoney } from '../../core/utils/format.utils';

@Component({
  selector: 'app-animated-money',
  template: `<span class="money">{{ formatted() }}</span>`,
})
export class AnimatedMoneyComponent implements OnDestroy {
  readonly value = input.required<number>();
  readonly currency = input('TND');
  readonly durationMs = input(520);

  private readonly displayed = signal(0);
  private rafId: number | null = null;
  private initialized = false;

  protected readonly formatted = computed(() => formatMoney(this.displayed(), this.currency()));

  constructor() {
    effect(() => {
      const target = Number(this.value()) || 0;
      const startFrom = this.initialized ? this.displayed() : 0;
      this.initialized = true;
      this.animateTo(startFrom, target);
    });
  }

  ngOnDestroy(): void {
    this.cancelFrame();
  }

  private animateTo(from: number, to: number): void {
    this.cancelFrame();

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (
      prefersReducedMotion ||
      typeof requestAnimationFrame === 'undefined' ||
      Math.abs(to - from) < 0.001
    ) {
      this.displayed.set(to);
      return;
    }

    const duration = Math.max(120, this.durationMs());
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      // Cubic ease-out for crisp financial counter feel
      const eased = 1 - Math.pow(1 - progress, 3);
      this.displayed.set(from + (to - from) * eased);

      if (progress < 1) {
        this.rafId = requestAnimationFrame(tick);
      } else {
        this.displayed.set(to);
        this.rafId = null;
      }
    };

    this.rafId = requestAnimationFrame(tick);
  }

  private cancelFrame(): void {
    if (this.rafId !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}
