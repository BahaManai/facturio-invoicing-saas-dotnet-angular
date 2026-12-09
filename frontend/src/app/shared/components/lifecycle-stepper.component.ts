import { Component, computed, input } from '@angular/core';
import { Check, LucideAngularModule, X } from 'lucide-angular';
import { InvoiceStatus, QuoteStatus } from '../../core/models/api.models';

interface StepItem {
  label: string;
  state: 'done' | 'current' | 'upcoming' | 'danger';
}

@Component({
  selector: 'app-lifecycle-stepper',
  imports: [LucideAngularModule],
  template: `
    <div class="w-full overflow-x-auto py-1">
      <ol class="flex items-center min-w-[380px]">
        @for (step of steps(); track step.label; let idx = $index; let last = $last) {
          <li class="flex items-center" [class.flex-1]="!last">
            <div class="flex items-center gap-2 shrink-0">
              <span
                class="flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold transition-colors"
                [class]="circleClass(step.state)"
              >
                @if (step.state === 'done') {
                  <lucide-icon [img]="CheckIcon" class="w-3.5 h-3.5" />
                } @else if (step.state === 'danger') {
                  <lucide-icon [img]="XIcon" class="w-3.5 h-3.5" />
                } @else {
                  <span>{{ idx + 1 }}</span>
                }
              </span>
              <span
                class="text-xs font-semibold whitespace-nowrap"
                [class]="labelClass(step.state)"
              >
                {{ step.label }}
              </span>
            </div>
            @if (!last) {
              <div
                class="mx-3 h-0.5 flex-1 rounded-full transition-colors"
                [class]="step.state === 'done' ? 'bg-indigo-500' : 'bg-slate-200 dark:bg-slate-700'"
              ></div>
            }
          </li>
        }
      </ol>
    </div>
  `,
})
export class LifecycleStepperComponent {
  readonly kind = input.required<'quote' | 'invoice'>();
  readonly status = input.required<QuoteStatus | InvoiceStatus>();

  protected readonly CheckIcon = Check;
  protected readonly XIcon = X;

  protected readonly steps = computed<StepItem[]>(() => {
    const status = this.status();

    if (this.kind() === 'quote') {
      if (status === 'Rejected' || status === 'Expired') {
        return [
          { label: 'Brouillon', state: 'done' },
          { label: 'Envoyé', state: 'done' },
          { label: status === 'Rejected' ? 'Refusé' : 'Expiré', state: 'danger' },
        ];
      }

      const order: QuoteStatus[] = ['Draft', 'Sent', 'Accepted', 'Converted'];
      const labels = ['Brouillon', 'Envoyé', 'Accepté', 'Converti'];
      const activeIdx = Math.max(0, order.indexOf(status as QuoteStatus));

      return labels.map((label, idx) => ({
        label,
        state:
          status === 'Converted'
            ? 'done'
            : idx < activeIdx
              ? 'done'
              : idx === activeIdx
                ? 'current'
                : 'upcoming',
      }));
    }

    // Invoice lifecycle
    if (status === 'Cancelled') {
      return [
        { label: 'Créée', state: 'done' },
        { label: 'Annulée', state: 'danger' },
      ];
    }

    if (status === 'Overdue') {
      return [
        { label: 'Brouillon', state: 'done' },
        { label: 'Émise & Verrouillée', state: 'done' },
        { label: 'En retard', state: 'danger' },
        { label: 'Soldée', state: 'upcoming' },
      ];
    }

    const order: InvoiceStatus[] = ['Draft', 'Issued', 'PartiallyPaid', 'Paid'];
    const labels = ['Brouillon', 'Émise & Verrouillée', 'Paiement', 'Soldée'];
    const activeIdx = Math.max(0, order.indexOf(status as InvoiceStatus));

    return labels.map((label, idx) => ({
      label,
      state:
        status === 'Paid'
          ? 'done'
          : idx < activeIdx
            ? 'done'
            : idx === activeIdx
              ? 'current'
              : 'upcoming',
    }));
  });

  protected circleClass(state: StepItem['state']): string {
    switch (state) {
      case 'done':
        return 'bg-indigo-600 text-white shadow-xs';
      case 'current':
        return 'bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 ring-2 ring-indigo-600 dark:ring-indigo-400';
      case 'danger':
        return 'bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 ring-2 ring-rose-500';
      default:
        return 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500';
    }
  }

  protected labelClass(state: StepItem['state']): string {
    switch (state) {
      case 'done':
        return 'text-slate-800 dark:text-slate-200';
      case 'current':
        return 'text-indigo-700 dark:text-indigo-300';
      case 'danger':
        return 'text-rose-700 dark:text-rose-300';
      default:
        return 'text-slate-400 dark:text-slate-500';
    }
  }
}
