import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BellRing,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  LucideAngularModule,
  Package,
  Receipt,
  RefreshCw,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-angular';
import { AuthService } from '../../core/auth/auth.service';
import { DashboardMetrics, extractApiErrorMessage } from '../../core/models/api.models';
import { DashboardService } from '../../core/services/dashboard.service';
import { NotificationsService } from '../../core/services/notifications.service';
import { formatMoney } from '../../core/utils/format.utils';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

@Component({
  selector: 'app-dashboard-page',
  imports: [RouterLink, DatePipe, LucideAngularModule, StatusBadgeComponent],
  template: `
    <div class="max-w-7xl mx-auto space-y-6">
      <!-- Header -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-slate-900">Tableau de bord</h1>
          <p class="mt-1 text-sm text-slate-600">
            Vue financière temps réel pour
            <strong>{{ authService.tenant()?.name ?? 'votre entreprise' }}</strong>
            @if (metrics()) {
              · Devise {{ metrics()!.currency }}
            }
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            (click)="loadMetrics()"
            [disabled]="loading()"
            class="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
          >
            <lucide-icon [img]="RefreshCwIcon" class="w-4 h-4" [class.animate-spin]="loading()" />
            <span>Actualiser</span>
          </button>
          <a
            routerLink="/app/quotes/new"
            class="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors"
          >
            <lucide-icon [img]="FileSpreadsheetIcon" class="w-4 h-4" />
            <span>+ Nouveau devis</span>
          </a>
          <a
            routerLink="/app/invoices/new"
            class="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors"
          >
            <lucide-icon [img]="ReceiptIcon" class="w-4 h-4" />
            <span>+ Nouvelle facture</span>
          </a>
        </div>
      </div>

      @if (errorMessage()) {
        <div class="flex items-start gap-2.5 rounded-xl bg-red-50 p-4 text-sm text-red-700 ring-1 ring-red-200">
          <lucide-icon [img]="AlertCircleIcon" class="w-4 h-4 mt-0.5 shrink-0" />
          <span>{{ errorMessage() }}</span>
        </div>
      }

      @if (loading() && !metrics()) {
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          @for (item of [1, 2, 3, 4]; track item) {
            <div class="h-28 rounded-2xl bg-white ring-1 ring-slate-200/80 p-5 animate-pulse">
              <div class="h-3 w-24 bg-slate-200 rounded"></div>
              <div class="mt-4 h-7 w-36 bg-slate-200 rounded"></div>
            </div>
          }
        </div>
      } @else if (metrics(); as m) {
        <!-- Primary KPI Cards -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div class="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/80">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold uppercase tracking-wider text-slate-500">CA Facturé</span>
              <div class="h-9 w-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <lucide-icon [img]="TrendingUpIcon" class="w-4 h-4" />
              </div>
            </div>
            <p class="mt-3 text-2xl font-bold tracking-tight text-slate-900">
              {{ formatAmount(m.totalInvoiced, m.currency) }}
            </p>
            <p class="mt-1 text-xs text-slate-500">
              {{ totalActiveInvoices(m) }} facture{{ totalActiveInvoices(m) > 1 ? 's' : '' }} émise{{ totalActiveInvoices(m) > 1 ? 's' : '' }}
              @if (m.draftInvoicesCount > 0) {
                · {{ m.draftInvoicesCount }} brouillon{{ m.draftInvoicesCount > 1 ? 's' : '' }}
              }
            </p>
          </div>

          <div class="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/80">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Encaissé</span>
              <div class="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <lucide-icon [img]="CheckCircle2Icon" class="w-4 h-4" />
              </div>
            </div>
            <p class="mt-3 text-2xl font-bold tracking-tight text-emerald-700">
              {{ formatAmount(m.totalCollected, m.currency) }}
            </p>
            <p class="mt-1 text-xs text-slate-500">
              Taux d'encaissement : <strong>{{ collectionRate() }}%</strong> · {{ m.paidInvoicesCount }} soldée{{ m.paidInvoicesCount > 1 ? 's' : '' }}
            </p>
          </div>

          <div class="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/80">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold uppercase tracking-wider text-slate-500">Reste à encaisser</span>
              <div class="h-9 w-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <lucide-icon [img]="WalletIcon" class="w-4 h-4" />
              </div>
            </div>
            <p class="mt-3 text-2xl font-bold tracking-tight text-slate-900">
              {{ formatAmount(m.totalOutstanding, m.currency) }}
            </p>
            <p class="mt-1 text-xs text-slate-500">
              {{ m.issuedInvoicesCount }} émise{{ m.issuedInvoicesCount > 1 ? 's' : '' }} · {{ m.partiallyPaidInvoicesCount }} partielle{{ m.partiallyPaidInvoicesCount > 1 ? 's' : '' }}
            </p>
          </div>

          <div
            class="rounded-2xl p-5 shadow-sm ring-1"
            [class]="
              m.overdueInvoicesCount > 0
                ? 'bg-rose-50/70 ring-rose-200'
                : 'bg-white ring-slate-200/80'
            "
          >
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold uppercase tracking-wider text-slate-600">Impayés en retard</span>
              <div
                class="h-9 w-9 rounded-xl flex items-center justify-center"
                [class]="m.overdueInvoicesCount > 0 ? 'bg-rose-100 text-rose-600' : 'bg-slate-100 text-slate-500'"
              >
                <lucide-icon [img]="AlertTriangleIcon" class="w-4 h-4" />
              </div>
            </div>
            <p
              class="mt-3 text-2xl font-bold tracking-tight"
              [class]="m.overdueInvoicesCount > 0 ? 'text-rose-700' : 'text-slate-900'"
            >
              {{ formatAmount(m.totalOverdueAmount, m.currency) }}
            </p>
            <p class="mt-1 text-xs" [class]="m.overdueInvoicesCount > 0 ? 'text-rose-700' : 'text-slate-500'">
              {{ m.overdueInvoicesCount }} facture{{ m.overdueInvoicesCount > 1 ? 's' : '' }} échue{{ m.overdueInvoicesCount > 1 ? 's' : '' }}
            </p>
          </div>
        </div>

        <!-- Secondary Metrics Strip -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <a
            routerLink="/app/clients"
            class="group rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/80 hover:ring-indigo-300 transition-all flex items-center justify-between"
          >
            <div class="flex items-center gap-3">
              <div class="h-10 w-10 rounded-xl bg-slate-100 text-slate-700 group-hover:bg-indigo-50 group-hover:text-indigo-600 flex items-center justify-center transition-colors">
                <lucide-icon [img]="UsersIcon" class="w-5 h-5" />
              </div>
              <div>
                <p class="text-xs font-medium text-slate-500">Portefeuille clients</p>
                <p class="text-lg font-bold text-slate-900">{{ m.clientsCount }}</p>
              </div>
            </div>
            <lucide-icon [img]="ArrowRightIcon" class="w-4 h-4 text-slate-400 group-hover:text-indigo-600 transition-colors" />
          </a>

          <a
            routerLink="/app/catalog"
            class="group rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/80 hover:ring-indigo-300 transition-all flex items-center justify-between"
          >
            <div class="flex items-center gap-3">
              <div class="h-10 w-10 rounded-xl bg-slate-100 text-slate-700 group-hover:bg-indigo-50 group-hover:text-indigo-600 flex items-center justify-center transition-colors">
                <lucide-icon [img]="PackageIcon" class="w-5 h-5" />
              </div>
              <div>
                <p class="text-xs font-medium text-slate-500">Catalogue actif</p>
                <p class="text-lg font-bold text-slate-900">{{ m.catalogItemsCount }}</p>
              </div>
            </div>
            <lucide-icon [img]="ArrowRightIcon" class="w-4 h-4 text-slate-400 group-hover:text-indigo-600 transition-colors" />
          </a>

          <a
            routerLink="/app/quotes"
            class="group rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/80 hover:ring-indigo-300 transition-all flex items-center justify-between"
          >
            <div class="flex items-center gap-3">
              <div class="h-10 w-10 rounded-xl bg-slate-100 text-slate-700 group-hover:bg-indigo-50 group-hover:text-indigo-600 flex items-center justify-center transition-colors">
                <lucide-icon [img]="FileSpreadsheetIcon" class="w-5 h-5" />
              </div>
              <div>
                <p class="text-xs font-medium text-slate-500">Conversion devis</p>
                <p class="text-lg font-bold text-slate-900">{{ m.quoteConversionRatePercent }}%</p>
              </div>
            </div>
            <span class="text-xs text-slate-500">{{ m.sentQuotesCount }} envoyé{{ m.sentQuotesCount > 1 ? 's' : '' }}</span>
          </a>

          <a
            routerLink="/app/reminders"
            class="group rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/80 hover:ring-indigo-300 transition-all flex items-center justify-between"
          >
            <div class="flex items-center gap-3">
              <div class="h-10 w-10 rounded-xl bg-slate-100 text-slate-700 group-hover:bg-amber-50 group-hover:text-amber-600 flex items-center justify-center transition-colors">
                <lucide-icon [img]="BellRingIcon" class="w-5 h-5" />
              </div>
              <div>
                <p class="text-xs font-medium text-slate-500">Relances à valider</p>
                <p class="text-lg font-bold text-slate-900">{{ m.pendingReminderDraftsCount }}</p>
              </div>
            </div>
            <span class="text-xs text-slate-500">{{ m.sentRemindersCount }} envoyée{{ m.sentRemindersCount > 1 ? 's' : '' }}</span>
          </a>
        </div>

        <!-- 6-Month Revenue Chart (Pure HTML/Tailwind) -->
        <div class="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200/80">
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-6">
            <div>
              <h2 class="text-base font-semibold text-slate-900">Évolution sur 6 mois</h2>
              <p class="text-xs text-slate-500">Comparaison mensuelle entre montants facturés et paiements encaissés ({{ m.currency }})</p>
            </div>
            <div class="flex items-center gap-4 text-xs font-medium text-slate-600">
              <span class="inline-flex items-center gap-1.5">
                <span class="h-2.5 w-2.5 rounded-sm bg-indigo-500"></span>
                <span>Facturé</span>
              </span>
              <span class="inline-flex items-center gap-1.5">
                <span class="h-2.5 w-2.5 rounded-sm bg-emerald-500"></span>
                <span>Encaissé</span>
              </span>
            </div>
          </div>

          <div class="grid grid-cols-6 gap-3 sm:gap-5 items-end h-52 pt-4 border-b border-slate-100 pb-3">
            @for (point of m.monthlyRevenue; track point.year + '-' + point.month) {
              <div class="flex flex-col items-center h-full justify-end gap-2">
                <div class="w-full flex items-end justify-center gap-1.5 h-36">
                  <div
                    class="w-4 sm:w-7 rounded-t-lg bg-indigo-500/90 hover:bg-indigo-600 transition-all"
                    [style.height.%]="barHeightPercent(point.invoicedAmount)"
                    [title]="'Facturé : ' + formatAmount(point.invoicedAmount, m.currency)"
                  ></div>
                  <div
                    class="w-4 sm:w-7 rounded-t-lg bg-emerald-500/90 hover:bg-emerald-600 transition-all"
                    [style.height.%]="barHeightPercent(point.collectedAmount)"
                    [title]="'Encaissé : ' + formatAmount(point.collectedAmount, m.currency)"
                  ></div>
                </div>
                <div class="text-center">
                  <p class="text-xs font-semibold text-slate-700 capitalize">{{ point.label }}</p>
                  <p class="hidden sm:block text-[11px] text-slate-400">
                    {{ point.invoicedAmount > 0 ? formatCompact(point.invoicedAmount) : '0' }}
                  </p>
                </div>
              </div>
            }
          </div>
        </div>

        <!-- Bottom Panels: Recent Invoices & Urgent Overdue -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <!-- Recent Invoices -->
          <div class="rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/80 overflow-hidden">
            <div class="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 class="text-base font-semibold text-slate-900">5 dernières factures</h2>
              <a
                routerLink="/app/invoices"
                class="text-xs font-semibold text-indigo-600 hover:text-indigo-500 inline-flex items-center gap-1"
              >
                <span>Tout voir</span>
                <lucide-icon [img]="ArrowRightIcon" class="w-3.5 h-3.5" />
              </a>
            </div>

            @if (m.recentInvoices.length === 0) {
              <div class="p-8 text-center text-sm text-slate-500">
                Aucune facture enregistrée pour le moment.
              </div>
            } @else {
              <div class="divide-y divide-slate-100">
                @for (inv of m.recentInvoices; track inv.id) {
                  <a
                    [routerLink]="['/app/invoices', inv.id]"
                    class="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                  >
                    <div class="min-w-0">
                      <div class="flex items-center gap-2">
                        <span class="font-semibold text-sm text-indigo-700 font-mono">{{ inv.invoiceNumber }}</span>
                        <app-status-badge kind="invoice" [value]="inv.status" />
                      </div>
                      <p class="mt-0.5 text-xs text-slate-500 truncate">
                        {{ inv.clientName }} · Échéance {{ inv.dueDate | date: 'dd/MM/yyyy' }}
                      </p>
                    </div>
                    <div class="text-right shrink-0">
                      <p class="text-sm font-semibold text-slate-900">
                        {{ formatAmount(inv.totalAmount, inv.currency) }}
                      </p>
                      @if (inv.remainingAmount > 0) {
                        <p class="text-xs text-amber-700">
                          Reste {{ formatAmount(inv.remainingAmount, inv.currency) }}
                        </p>
                      }
                    </div>
                  </a>
                }
              </div>
            }
          </div>

          <!-- Urgent Overdue Invoices -->
          <div class="rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/80 overflow-hidden">
            <div class="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div class="flex items-center gap-2">
                <lucide-icon [img]="ClockIcon" class="w-4 h-4 text-rose-500" />
                <h2 class="text-base font-semibold text-slate-900">Factures urgentes en retard</h2>
              </div>
              <a
                routerLink="/app/reminders"
                class="text-xs font-semibold text-indigo-600 hover:text-indigo-500 inline-flex items-center gap-1"
              >
                <span>Relances IA</span>
                <lucide-icon [img]="ArrowRightIcon" class="w-3.5 h-3.5" />
              </a>
            </div>

            @if (m.urgentOverdueInvoices.length === 0) {
              <div class="p-8 text-center space-y-2">
                <div class="mx-auto h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <lucide-icon [img]="CheckCircle2Icon" class="w-5 h-5" />
                </div>
                <p class="text-sm font-medium text-slate-900">Aucun impayé en retard</p>
                <p class="text-xs text-slate-500">Toutes vos factures émises sont à jour ou déjà encaissées.</p>
              </div>
            } @else {
              <div class="divide-y divide-slate-100">
                @for (inv of m.urgentOverdueInvoices; track inv.id) {
                  <a
                    [routerLink]="['/app/invoices', inv.id]"
                    class="px-5 py-3.5 flex items-center justify-between gap-3 bg-rose-50/30 hover:bg-rose-50/60 transition-colors"
                  >
                    <div class="min-w-0">
                      <div class="flex items-center gap-2">
                        <span class="font-semibold text-sm text-slate-900 font-mono">{{ inv.invoiceNumber }}</span>
                        <app-status-badge kind="invoice" [value]="inv.status" />
                      </div>
                      <p class="mt-0.5 text-xs text-rose-700 truncate">
                        {{ inv.clientName }} · Échue le {{ inv.dueDate | date: 'dd/MM/yyyy' }}
                      </p>
                    </div>
                    <div class="text-right shrink-0">
                      <p class="text-sm font-bold text-rose-700">
                        {{ formatAmount(inv.remainingAmount, inv.currency) }}
                      </p>
                      <p class="text-[11px] text-slate-500">
                        sur {{ formatAmount(inv.totalAmount, inv.currency) }}
                      </p>
                    </div>
                  </a>
                }
              </div>
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class DashboardPageComponent implements OnInit {
  protected readonly authService = inject(AuthService);
  private readonly dashboardService = inject(DashboardService);
  private readonly notifications = inject(NotificationsService);

  protected readonly TrendingUpIcon = TrendingUp;
  protected readonly CheckCircle2Icon = CheckCircle2;
  protected readonly WalletIcon = Wallet;
  protected readonly AlertTriangleIcon = AlertTriangle;
  protected readonly AlertCircleIcon = AlertCircle;
  protected readonly UsersIcon = Users;
  protected readonly PackageIcon = Package;
  protected readonly FileSpreadsheetIcon = FileSpreadsheet;
  protected readonly ReceiptIcon = Receipt;
  protected readonly BellRingIcon = BellRing;
  protected readonly RefreshCwIcon = RefreshCw;
  protected readonly ArrowRightIcon = ArrowRight;
  protected readonly ClockIcon = Clock;

  protected readonly metrics = signal<DashboardMetrics | null>(null);
  protected readonly loading = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly collectionRate = computed(() => {
    const m = this.metrics();
    if (!m || m.totalInvoiced <= 0) return 0;
    return Math.min(100, Math.round((m.totalCollected / m.totalInvoiced) * 100));
  });

  private readonly maxMonthlyValue = computed(() => {
    const m = this.metrics();
    if (!m || m.monthlyRevenue.length === 0) return 0;
    return Math.max(
      ...m.monthlyRevenue.flatMap((p) => [p.invoicedAmount, p.collectedAmount]),
      0,
    );
  });

  constructor() {
    effect(() => {
      const latest = this.notifications.latestEvent();
      if (latest) {
        this.loadMetrics();
      }
    });
  }

  ngOnInit(): void {
    this.loadMetrics();
  }

  protected loadMetrics(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.dashboardService.getMetrics().subscribe({
      next: (res) => {
        this.metrics.set(res);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(extractApiErrorMessage(err));
      },
    });
  }

  protected formatAmount(amount: number, currency: string): string {
    return formatMoney(amount, currency);
  }

  protected formatCompact(amount: number): string {
    return new Intl.NumberFormat('fr-FR', {
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(amount);
  }

  protected totalActiveInvoices(m: DashboardMetrics): number {
    return (
      m.issuedInvoicesCount +
      m.partiallyPaidInvoicesCount +
      m.overdueInvoicesCount +
      m.paidInvoicesCount
    );
  }

  protected barHeightPercent(value: number): number {
    const max = this.maxMonthlyValue();
    if (max <= 0 || value <= 0) return 4;
    return Math.max(8, Math.round((value / max) * 100));
  }
}
