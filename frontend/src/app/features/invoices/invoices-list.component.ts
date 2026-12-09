import { DatePipe } from '@angular/common';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Loader2,
  Lock,
  LucideAngularModule,
  Pencil,
  Plus,
  Receipt,
  Search,
  X,
} from 'lucide-angular';
import { EMPTY, Subject, catchError, debounceTime, distinctUntilChanged, switchMap, tap } from 'rxjs';
import {
  InvoiceStatus,
  InvoiceSummary,
  extractApiErrorMessage,
} from '../../core/models/api.models';
import { AccountingService } from '../../core/services/accounting.service';
import { InvoicesService } from '../../core/services/invoices.service';
import { NotificationsService } from '../../core/services/notifications.service';
import { downloadBlob, formatMoney } from '../../core/utils/format.utils';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

@Component({
  selector: 'app-invoices-list',
  imports: [RouterLink, FormsModule, DatePipe, LucideAngularModule, StatusBadgeComponent],
  template: `
    <div class="max-w-7xl mx-auto space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 class="font-display text-2xl font-bold tracking-tight text-slate-900">
            Factures &amp; Encaissements
          </h1>
          <p class="mt-1 text-sm text-slate-500">
            Numérotation séquentielle, verrouillage comptable et suivi des paiements
            · <span class="money font-medium">{{ totalCount() }}</span> facture{{ totalCount() > 1 ? 's' : '' }}.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            (click)="onExportCsv()"
            [disabled]="exportingCsv()"
            class="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 active:scale-[0.98] disabled:opacity-50 transition-all cursor-pointer"
          >
            <lucide-icon
              [img]="exportingCsv() ? Loader2Icon : DownloadIcon"
              [class]="exportingCsv() ? 'w-4 h-4 animate-spin' : 'w-4 h-4'"
            />
            <span>Exporter CSV</span>
          </button>

          <a
            routerLink="/app/invoices/new"
            class="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 active:scale-[0.98] transition-all"
          >
            <lucide-icon [img]="PlusIcon" class="w-4 h-4" />
            <span>Nouvelle facture</span>
          </a>
        </div>
      </div>

      @if (errorMessage()) {
        <div class="flex items-start gap-2.5 rounded-xl bg-rose-50 p-3.5 text-sm text-rose-700 ring-1 ring-rose-200">
          <lucide-icon [img]="AlertCircleIcon" class="w-4 h-4 mt-0.5 shrink-0" />
          <span>{{ errorMessage() }}</span>
        </div>
      }

      <div class="card-fintech rounded-2xl overflow-hidden">
        <!-- Filters -->
        <div class="p-4 border-b border-slate-100 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="flex flex-wrap gap-1.5">
              @for (opt of statusOptions; track opt.value) {
                <button
                  type="button"
                  (click)="selectStatus(opt.value)"
                  class="rounded-xl px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer"
                  [class]="
                    selectedStatus() === opt.value
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                  "
                >
                  {{ opt.label }}
                </button>
              }
            </div>

            <label class="inline-flex items-center gap-2 text-xs font-semibold text-rose-700 cursor-pointer">
              <input
                type="checkbox"
                [(ngModel)]="overdueOnly"
                (change)="onFilterChange()"
                class="h-4 w-4 rounded border-rose-300 text-rose-600 focus:ring-rose-500"
              />
              <span>Impayés en retard uniquement</span>
            </label>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="relative flex-1 min-w-[220px] max-w-md">
              <div class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                <lucide-icon [img]="SearchIcon" class="w-4 h-4" />
              </div>
              <input
                type="text"
                [ngModel]="searchTerm()"
                (ngModelChange)="onSearchInput($event)"
                placeholder="Rechercher une facture (FAC-...) ou un client..."
                class="block w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-10 py-2 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
              />
              <div class="absolute inset-y-0 right-0 flex items-center pr-2.5">
                @if (searching()) {
                  <lucide-icon [img]="Loader2Icon" class="w-4 h-4 text-indigo-500 animate-spin" />
                } @else if (searchTerm()) {
                  <button
                    type="button"
                    (click)="clearSearch()"
                    aria-label="Effacer la recherche"
                    class="rounded-lg p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-600 cursor-pointer"
                  >
                    <lucide-icon [img]="XIcon" class="w-3.5 h-3.5" />
                  </button>
                }
              </div>
            </div>
            <span class="text-xs text-slate-400 money">
              {{ totalCount() }} résultat{{ totalCount() > 1 ? 's' : '' }}
            </span>
          </div>
        </div>

        @if (initialLoading()) {
          <div class="p-6 space-y-3">
            @for (row of [1, 2, 3, 4]; track row) {
              <div class="flex items-center justify-between gap-4">
                <div class="h-4 w-32 rounded skeleton-shimmer"></div>
                <div class="h-4 w-44 rounded skeleton-shimmer flex-1 max-w-xs"></div>
                <div class="h-5 w-24 rounded-full skeleton-shimmer"></div>
                <div class="h-4 w-28 rounded skeleton-shimmer"></div>
              </div>
            }
          </div>
        } @else if (invoices().length === 0) {
          <div class="p-14 text-center">
            <div class="mx-auto h-12 w-12 rounded-2xl bg-indigo-50 text-indigo-500 ring-1 ring-indigo-100 flex items-center justify-center">
              <lucide-icon [img]="ReceiptIcon" class="w-6 h-6" />
            </div>
            <h3 class="mt-3 text-sm font-bold text-slate-900">Aucune facture trouvée</h3>
            <p class="mt-1 text-xs text-slate-500 max-w-xs mx-auto">
              Créez une nouvelle facture directe ou convertissez un devis accepté.
            </p>
            <a
              routerLink="/app/invoices/new"
              class="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <lucide-icon [img]="PlusIcon" class="w-4 h-4" />
              <span>Créer une facture</span>
            </a>
          </div>
        } @else {
          <div class="overflow-x-auto">
            <table class="min-w-full divide-y divide-slate-200/80 text-sm">
              <thead class="bg-slate-50/80 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th class="px-5 py-3.5">Numéro</th>
                  <th class="px-5 py-3.5">Client</th>
                  <th class="px-5 py-3.5">Dates</th>
                  <th class="px-5 py-3.5">Statut</th>
                  <th class="px-5 py-3.5 text-right">Total TTC</th>
                  <th class="px-5 py-3.5 text-right">Encaissement</th>
                  <th class="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 bg-white">
                @for (inv of invoices(); track inv.id) {
                  <tr class="hover:bg-slate-50/80 transition-colors">
                    <td class="px-5 py-3.5">
                      <div class="flex items-center gap-1.5">
                        <a
                          [routerLink]="['/app/invoices', inv.id]"
                          class="font-mono font-semibold text-indigo-700 hover:underline"
                        >
                          {{ inv.invoiceNumber }}
                        </a>
                        @if (inv.isLocked) {
                          <span title="Facture verrouillée comptablement" class="text-slate-400">
                            <lucide-icon [img]="LockIcon" class="w-3.5 h-3.5" />
                          </span>
                        }
                      </div>
                    </td>
                    <td class="px-5 py-3.5 font-semibold text-slate-900">{{ inv.clientName }}</td>
                    <td class="px-5 py-3.5 text-xs text-slate-600 money">
                      <p>Émise le {{ inv.issueDate | date: 'dd/MM/yyyy' }}</p>
                      <p [class]="inv.status === 'Overdue' ? 'text-rose-600 font-semibold' : 'text-slate-400'">
                        Échéance {{ inv.dueDate | date: 'dd/MM/yyyy' }}
                      </p>
                    </td>
                    <td class="px-5 py-3.5">
                      <app-status-badge kind="invoice" [value]="inv.status" />
                    </td>
                    <td class="px-5 py-3.5 text-right font-semibold text-slate-900 money">
                      {{ formatAmount(inv.totalAmount, inv.currency) }}
                    </td>
                    <td class="px-5 py-3.5 text-right">
                      <div class="inline-flex flex-col items-end min-w-[120px] gap-1">
                        <span class="text-xs font-semibold text-emerald-700 money">
                          {{ formatAmount(inv.amountPaid, inv.currency) }}
                        </span>
                        <div class="h-1.5 w-24 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            class="h-full rounded-full transition-all"
                            [class]="
                              inv.status === 'Paid'
                                ? 'bg-emerald-500'
                                : inv.status === 'Overdue'
                                  ? 'bg-rose-400'
                                  : 'bg-indigo-500'
                            "
                            [style.width.%]="paidRatio(inv)"
                          ></div>
                        </div>
                        @if (inv.remainingAmount > 0 && inv.status !== 'Cancelled') {
                          <span
                            class="text-[11px] money"
                            [class]="inv.status === 'Overdue' ? 'text-rose-600 font-semibold' : 'text-amber-700'"
                          >
                            Reste {{ formatAmount(inv.remainingAmount, inv.currency) }}
                          </span>
                        }
                      </div>
                    </td>
                    <td class="px-5 py-3.5 text-right whitespace-nowrap space-x-1">
                      <a
                        [routerLink]="['/app/invoices', inv.id]"
                        class="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <lucide-icon [img]="EyeIcon" class="w-3.5 h-3.5" />
                        <span>Ouvrir</span>
                      </a>
                      @if (inv.status === 'Draft' && !inv.isLocked) {
                        <a
                          [routerLink]="['/app/invoices', inv.id, 'edit']"
                          class="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-indigo-600 hover:bg-indigo-50"
                        >
                          <lucide-icon [img]="PencilIcon" class="w-3.5 h-3.5" />
                          <span>Éditer</span>
                        </a>
                      }
                      <button
                        type="button"
                        (click)="onDownloadPdf(inv)"
                        [disabled]="downloadingId() === inv.id"
                        class="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                      >
                        <lucide-icon [img]="DownloadIcon" class="w-3.5 h-3.5" />
                        <span>PDF</span>
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          @if (totalPages() > 1) {
            <div class="px-5 py-3.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
              <span class="money">Page {{ page() }} sur {{ totalPages() }} · {{ totalCount() }} résultats</span>
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  [disabled]="page() <= 1"
                  (click)="goToPage(page() - 1)"
                  class="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  <lucide-icon [img]="ChevronLeftIcon" class="w-3.5 h-3.5" />
                  <span>Précédent</span>
                </button>
                <button
                  type="button"
                  [disabled]="page() >= totalPages()"
                  (click)="goToPage(page() + 1)"
                  class="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  <span>Suivant</span>
                  <lucide-icon [img]="ChevronRightIcon" class="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          }
        }
      </div>
    </div>
  `,
})
export class InvoicesListComponent implements OnInit {
  private readonly invoicesService = inject(InvoicesService);
  private readonly accountingService = inject(AccountingService);
  private readonly notifications = inject(NotificationsService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly PlusIcon = Plus;
  protected readonly SearchIcon = Search;
  protected readonly Loader2Icon = Loader2;
  protected readonly XIcon = X;
  protected readonly ReceiptIcon = Receipt;
  protected readonly EyeIcon = Eye;
  protected readonly PencilIcon = Pencil;
  protected readonly DownloadIcon = Download;
  protected readonly LockIcon = Lock;
  protected readonly AlertCircleIcon = AlertCircle;
  protected readonly ChevronLeftIcon = ChevronLeft;
  protected readonly ChevronRightIcon = ChevronRight;

  protected readonly statusOptions: { label: string; value: InvoiceStatus | '' }[] = [
    { label: 'Toutes', value: '' },
    { label: 'Brouillons', value: 'Draft' },
    { label: 'Émises', value: 'Issued' },
    { label: 'Partielles', value: 'PartiallyPaid' },
    { label: 'En retard', value: 'Overdue' },
    { label: 'Payées', value: 'Paid' },
    { label: 'Annulées', value: 'Cancelled' },
  ];

  protected readonly invoices = signal<InvoiceSummary[]>([]);
  protected readonly totalCount = signal(0);
  protected readonly page = signal(1);
  protected readonly totalPages = signal(1);
  protected readonly selectedStatus = signal<InvoiceStatus | ''>('');
  protected readonly initialLoading = signal(true);
  protected readonly searching = signal(false);
  protected readonly downloadingId = signal<string | null>(null);
  protected readonly exportingCsv = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly searchTerm = signal('');

  protected overdueOnly = false;

  private readonly searchInput$ = new Subject<string>();
  private readonly loadTrigger$ = new Subject<void>();

  constructor() {
    this.searchInput$
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => {
        this.page.set(1);
        this.loadTrigger$.next();
      });

    this.loadTrigger$
      .pipe(
        tap(() => {
          this.searching.set(true);
          this.errorMessage.set(null);
        }),
        switchMap(() =>
          this.invoicesService
            .getAll({
              status: this.selectedStatus(),
              overdueOnly: this.overdueOnly,
              search: this.searchTerm(),
              page: this.page(),
              pageSize: 20,
            })
            .pipe(
              catchError((err) => {
                this.searching.set(false);
                this.initialLoading.set(false);
                this.errorMessage.set(extractApiErrorMessage(err));
                return EMPTY;
              }),
            ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((res) => {
        this.invoices.set(res.items);
        this.totalCount.set(res.totalCount);
        this.totalPages.set(Math.max(1, res.totalPages));
        this.searching.set(false);
        this.initialLoading.set(false);
      });
  }

  ngOnInit(): void {
    this.loadTrigger$.next();
  }

  protected selectStatus(status: InvoiceStatus | ''): void {
    this.selectedStatus.set(status);
    this.page.set(1);
    this.loadTrigger$.next();
  }

  protected onSearchInput(value: string): void {
    this.searchTerm.set(value);
    this.searchInput$.next(value.trim());
  }

  protected clearSearch(): void {
    this.searchTerm.set('');
    this.page.set(1);
    this.loadTrigger$.next();
  }

  protected onFilterChange(): void {
    this.page.set(1);
    this.loadTrigger$.next();
  }

  protected goToPage(target: number): void {
    if (target < 1 || target > this.totalPages()) return;
    this.page.set(target);
    this.loadTrigger$.next();
  }

  protected onExportCsv(): void {
    if (this.exportingCsv()) return;
    this.exportingCsv.set(true);
    this.accountingService
      .exportInvoicesCsv({ status: this.selectedStatus() || undefined })
      .subscribe({
        next: (blob) => {
          const stamp = new Date().toISOString().slice(0, 10).replaceAll('-', '');
          downloadBlob(blob, `facturio-factures-${stamp}.csv`);
          this.exportingCsv.set(false);
          this.notifications.notifyLocal('Export CSV téléchargé', 'Journal des factures prêt pour Excel.');
        },
        error: (err) => {
          this.exportingCsv.set(false);
          this.notifications.notifyLocal('Erreur Export CSV', extractApiErrorMessage(err), 'Error');
        },
      });
  }

  protected onDownloadPdf(inv: InvoiceSummary): void {
    this.downloadingId.set(inv.id);
    this.invoicesService.downloadPdf(inv.id).subscribe({
      next: (blob) => {
        downloadBlob(blob, `${inv.invoiceNumber}.pdf`);
        this.downloadingId.set(null);
      },
      error: (err) => {
        this.downloadingId.set(null);
        this.notifications.notifyLocal('Erreur PDF', extractApiErrorMessage(err), 'Error');
      },
    });
  }

  protected paidRatio(inv: InvoiceSummary): number {
    if (inv.totalAmount <= 0) return 0;
    return Math.min(100, Math.round((inv.amountPaid / inv.totalAmount) * 100));
  }

  protected formatAmount(amount: number, currency: string): string {
    return formatMoney(amount, currency);
  }
}
