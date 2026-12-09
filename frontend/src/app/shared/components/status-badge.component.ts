import { Component, computed, input } from '@angular/core';
import {
  InvoiceStatus,
  QuoteStatus,
  ReminderLevel,
  ReminderStatus,
} from '../../core/models/api.models';

export type BadgeKind = 'quote' | 'invoice' | 'reminderStatus' | 'reminderLevel';

@Component({
  selector: 'app-status-badge',
  template: `
    <span
      class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset"
      [class]="badgeConfig().classes"
    >
      <span class="h-1.5 w-1.5 rounded-full" [class]="badgeConfig().dot"></span>
      <span>{{ badgeConfig().label }}</span>
    </span>
  `,
})
export class StatusBadgeComponent {
  readonly kind = input.required<BadgeKind>();
  readonly value = input.required<
    QuoteStatus | InvoiceStatus | ReminderStatus | ReminderLevel | string
  >();

  protected readonly badgeConfig = computed(() => {
    const kind = this.kind();
    const val = this.value();

    if (kind === 'quote') {
      switch (val) {
        case 'Draft':
          return {
            label: 'Brouillon',
            classes: 'bg-slate-100 text-slate-700 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700',
            dot: 'bg-slate-400',
          };
        case 'Sent':
          return {
            label: 'Envoyé',
            classes: 'bg-blue-50 text-blue-700 ring-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:ring-blue-500/30',
            dot: 'bg-blue-500',
          };
        case 'Accepted':
          return {
            label: 'Accepté',
            classes: 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30',
            dot: 'bg-emerald-500',
          };
        case 'Rejected':
          return {
            label: 'Refusé',
            classes: 'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/30',
            dot: 'bg-rose-500',
          };
        case 'Expired':
          return {
            label: 'Expiré',
            classes: 'bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30',
            dot: 'bg-amber-500',
          };
        case 'Converted':
          return {
            label: 'Converti',
            classes: 'bg-indigo-50 text-indigo-700 ring-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-500/30',
            dot: 'bg-indigo-500',
          };
      }
    }

    if (kind === 'invoice') {
      switch (val) {
        case 'Draft':
          return {
            label: 'Brouillon',
            classes: 'bg-slate-100 text-slate-700 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700',
            dot: 'bg-slate-400',
          };
        case 'Issued':
          return {
            label: 'Émise',
            classes: 'bg-blue-50 text-blue-700 ring-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:ring-blue-500/30',
            dot: 'bg-blue-500',
          };
        case 'PartiallyPaid':
          return {
            label: 'Partiellement payée',
            classes: 'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30',
            dot: 'bg-amber-500',
          };
        case 'Paid':
          return {
            label: 'Payée',
            classes: 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30',
            dot: 'bg-emerald-500',
          };
        case 'Overdue':
          return {
            label: 'En retard',
            classes: 'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/30',
            dot: 'bg-rose-500',
          };
        case 'Cancelled':
          return {
            label: 'Annulée',
            classes: 'bg-slate-100 text-slate-500 ring-slate-200 line-through dark:bg-slate-800 dark:text-slate-400 dark:ring-slate-700',
            dot: 'bg-slate-400',
          };
      }
    }

    if (kind === 'reminderStatus') {
      switch (val) {
        case 'Draft':
          return {
            label: 'À valider',
            classes: 'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30',
            dot: 'bg-amber-500',
          };
        case 'Sent':
          return {
            label: 'Envoyée',
            classes: 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30',
            dot: 'bg-emerald-500',
          };
        case 'Failed':
          return {
            label: 'Échec envoi',
            classes: 'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/30',
            dot: 'bg-rose-500',
          };
      }
    }

    if (kind === 'reminderLevel') {
      switch (val) {
        case 'Friendly':
          return {
            label: 'Amiable (J+3)',
            classes: 'bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:ring-sky-500/30',
            dot: 'bg-sky-500',
          };
        case 'Formal':
          return {
            label: 'Formelle (J+15)',
            classes: 'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30',
            dot: 'bg-amber-500',
          };
        case 'FinalNotice':
          return {
            label: 'Mise en demeure (J+30)',
            classes: 'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/30',
            dot: 'bg-rose-500',
          };
      }
    }

    return {
      label: String(val),
      classes: 'bg-slate-100 text-slate-700 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700',
      dot: 'bg-slate-400',
    };
  });
}
