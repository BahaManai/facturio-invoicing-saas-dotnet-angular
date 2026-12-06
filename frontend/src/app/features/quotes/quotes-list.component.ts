import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileSpreadsheet,
  LucideAngularModule,
  Pencil,
  Plus,
  Receipt,
  Search,
} from 'lucide-angular';
import {
  QuoteStatus,
  QuoteSummary,
  extractApiErrorMessage,
} from '../../core/models/api.models';
import { NotificationsService } from '../../core/services/notifications.service';
import { QuotesService } from '../../core/services/quotes.service';
import { downloadBlob, formatMoney } from '../../core/utils/format.utils';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

@Component({
  selector: 'app-quotes-list',
  imports: [RouterLink, FormsModule, DatePipe, LucideAngularModule, StatusBadgeComponent],
  template: `
    <div class="max-w-7xl mx-auto space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 class="font-display text-2xl font-bold tracking-tight text-slate-900">Devis</h1>
          <p class="mt-1 text-sm text-slate-500">
            Propositions commerciales, suivi d'acceptation client et conversion en factures
            · <span class="money font-medium">{{ totalCount() }}</span> devis.
          </p>
        </div>

        <a
          routerLink="/app/quotes/new"
          class="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 active:scale-[0.98] transition-all"
        >
          <lucide-icon [img]="PlusIcon" class="w-4 h-4" />
          <span>Nouveau devis</span>
        </a>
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

          <div class="flex flex-wrap items-center gap-3">
            <div class="relative flex-1 min-w-[220px] max-w-md">
              <div class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                <lucide-icon [img]="SearchIcon" class="w-4 h-4" />
              </div>
              <input
                type="text"
                [(ngModel)]="searchTerm"
                (keyup.enter)="onSearch()"
                placeholder="Rechercher par numéro (DEV-...) ou client..."
                class="block w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-3 py-2 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
              />
            </div>
            <button
              type="button"
              (click)="onSearch()"
              class="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Rechercher
            </button>
          </div>
        </div>

        @if (loading()) {
          <div class="p-6 space-y-3">
            @for (row of [1, 2, 3, 4]; track row) {
              <div class="flex items-center justify-between gap-4">
                <div class="h-4 w-32 rounded skeleton-shimmer"></div>
                <div class="h-4 w-44 rounded skeleton-shimmer flex-1 max-w-xs"></div>
                <div class="h-5 w-20 rounded-full skeleton-shimmer"></div>
                <div class="h-4 w-24 rounded skeleton-shimmer"></div>
              </div>
            }
          </div>
        } @else if (quotes().length === 0) {
          <div class="p-14 text-center">
            <div class="mx-auto h-12 w-12 rounded-2xl bg-indigo-50 text-indigo-500 ring-1 ring-indigo-100 flex items-center justify-center">
              <lucide-icon [img]="FileSpreadsheetIcon" class="w-6 h-6" />
            </div>
            <h3 class="mt-3 text-sm font-bold text-slate-900">Aucun devis trouvé</h3>
            <p class="mt-1 text-xs text-slate-500 max-w-xs mx-auto">
              Créez votre premier devis multi-lignes pour l'envoyer par e-mail avec son PDF.
            </p>
            <a
              routerLink="/app/quotes/new"
              class="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <lucide-icon [img]="PlusIcon" class="w-4 h-4" />
              <span>Créer un devis</span>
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
                  <th class="px-5 py-3.5 text-right">Montant TTC</th>
                  <th class="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 bg-white">
                @for (quote of quotes(); track quote.id) {
                  <tr class="hover:bg-slate-50/80 transition-colors">
                    <td class="px-5 py-3.5 font-mono font-semibold text-indigo-700">
                      <a [routerLink]="['/app/quotes', quote.id]" class="hover:underline">
                        {{ quote.quoteNumber }}
                      </a>
                    </td>
                    <td class="px-5 py-3.5 font-semibold text-slate-900">{{ quote.clientName }}</td>
                    <td class="px-5 py-3.5 text-xs text-slate-600 money">
                      <p>Émis le {{ quote.issueDate | date: 'dd/MM/yyyy' }}</p>
                      <p class="text-slate-400">Valide jusqu'au {{ quote.validUntil | date: 'dd/MM/yyyy' }}</p>
                    </td>
                    <td class="px-5 py-3.5">
                      <app-status-badge kind="quote" [value]="quote.status" />
                    </td>
                    <td class="px-5 py-3.5 text-right font-semibold text-slate-900 money">
                      {{ formatAmount(quote.totalAmount, quote.currency) }}
                    </td>
                    <td class="px-5 py-3.5 text-right whitespace-nowrap space-x-1">
                      <a
                        [routerLink]="['/app/quotes', quote.id]"
                        class="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <lucide-icon [img]="EyeIcon" class="w-3.5 h-3.5" />
                        <span>Ouvrir</span>
                      </a>
                      @if (quote.status === 'Draft') {
                        <a
                          [routerLink]="['/app/quotes', quote.id, 'edit']"
                          class="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-indigo-600 hover:bg-indigo-50"
                        >
                          <lucide-icon [img]="PencilIcon" class="w-3.5 h-3.5" />
                          <span>Éditer</span>
                        </a>
                      }
                      @if (quote.convertedInvoiceId) {
                        <a
                          [routerLink]="['/app/invoices', quote.convertedInvoiceId]"
                          class="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
                        >
                          <lucide-icon [img]="ReceiptIcon" class="w-3.5 h-3.5" />
                          <span>Facture</span>
                        </a>
                      }
                      <button
                        type="button"
                        (click)="onDownloadPdf(quote)"
                        [disabled]="downloadingId() === quote.id"
                        title="Télécharger le PDF"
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
export class QuotesListComponent implements OnInit {
  private readonly quotesService = inject(QuotesService);
  private readonly notifications = inject(NotificationsService);

  protected readonly PlusIcon = Plus;
  protected readonly SearchIcon = Search;
  protected readonly FileSpreadsheetIcon = FileSpreadsheet;
  protected readonly EyeIcon = Eye;
  protected readonly PencilIcon = Pencil;
  protected readonly DownloadIcon = Download;
  protected readonly ReceiptIcon = Receipt;
  protected readonly AlertCircleIcon = AlertCircle;
  protected readonly ChevronLeftIcon = ChevronLeft;
  protected readonly ChevronRightIcon = ChevronRight;

  protected readonly statusOptions: { label: string; value: QuoteStatus | '' }[] = [
    { label: 'Tous', value: '' },
    { label: 'Brouillons', value: 'Draft' },
    { label: 'Envoyés', value: 'Sent' },
    { label: 'Acceptés', value: 'Accepted' },
    { label: 'Convertis', value: 'Converted' },
    { label: 'Refusés', value: 'Rejected' },
    { label: 'Expirés', value: 'Expired' },
  ];

  protected readonly quotes = signal<QuoteSummary[]>([]);
  protected readonly totalCount = signal(0);
  protected readonly page = signal(1);
  protected readonly totalPages = signal(1);
  protected readonly selectedStatus = signal<QuoteStatus | ''>('');
  protected readonly loading = signal(false);
  protected readonly downloadingId = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);

  protected searchTerm = '';

  ngOnInit(): void {
    this.loadQuotes();
  }

  protected selectStatus(status: QuoteStatus | ''): void {
    this.selectedStatus.set(status);
    this.page.set(1);
    this.loadQuotes();
  }

  protected onSearch(): void {
    this.page.set(1);
    this.loadQuotes();
  }

  protected goToPage(target: number): void {
    if (target < 1 || target > this.totalPages()) return;
    this.page.set(target);
    this.loadQuotes();
  }

  protected loadQuotes(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.quotesService
      .getAll({
        status: this.selectedStatus(),
        search: this.searchTerm,
        page: this.page(),
        pageSize: 20,
      })
      .subscribe({
        next: (res) => {
          this.quotes.set(res.items);
          this.totalCount.set(res.totalCount);
          this.totalPages.set(Math.max(1, res.totalPages));
          this.loading.set(false);
        },
        error: (err) => {
          this.loading.set(false);
          this.errorMessage.set(extractApiErrorMessage(err));
        },
      });
  }

  protected onDownloadPdf(quote: QuoteSummary): void {
    this.downloadingId.set(quote.id);
    this.quotesService.downloadPdf(quote.id).subscribe({
      next: (blob) => {
        downloadBlob(blob, `${quote.quoteNumber}.pdf`);
        this.downloadingId.set(null);
      },
      error: (err) => {
        this.downloadingId.set(null);
        this.notifications.notifyLocal('Erreur PDF', extractApiErrorMessage(err), 'Error');
      },
    });
  }

  protected formatAmount(amount: number, currency: string): string {
    return formatMoney(amount, currency);
  }
}
