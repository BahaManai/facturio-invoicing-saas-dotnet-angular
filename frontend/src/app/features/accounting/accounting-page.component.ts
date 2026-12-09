import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  AlertCircle,
  Calendar,
  CreditCard,
  Download,
  FileSpreadsheet,
  FileText,
  Landmark,
  Loader2,
  LucideAngularModule,
  Percent,
  Receipt,
  RefreshCw,
  Stamp,
  Users,
  Wallet,
} from 'lucide-angular';
import { Client, VatSummary, extractApiErrorMessage } from '../../core/models/api.models';
import { AccountingService } from '../../core/services/accounting.service';
import { ClientsService } from '../../core/services/clients.service';
import { NotificationsService } from '../../core/services/notifications.service';
import { downloadBlob, formatMoney } from '../../core/utils/format.utils';
import { AnimatedMoneyComponent } from '../../shared/components/animated-money.component';

type PeriodPreset = 'thisMonth' | 'lastMonth' | 'thisQuarter' | 'thisYear' | 'custom';

@Component({
  selector: 'app-accounting-page',
  imports: [FormsModule, LucideAngularModule, AnimatedMoneyComponent],
  template: `
    <div class="max-w-7xl mx-auto space-y-6">
      <!-- Header -->
      <div class="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 class="font-display text-2xl font-bold tracking-tight text-slate-900">
            Comptabilité &amp; TVA
          </h1>
          <p class="mt-1 text-sm text-slate-500">
            Ventilation fiscale par taux de TVA, timbre fiscal et exports comptables Excel (CSV UTF-8).
          </p>
        </div>

        <button
          type="button"
          (click)="loadVatSummary()"
          [disabled]="loading()"
          class="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 active:scale-[0.98] disabled:opacity-50 transition-all cursor-pointer self-start sm:self-auto"
        >
          <lucide-icon [img]="RefreshCwIcon" class="w-3.5 h-3.5" [class.animate-spin]="loading()" />
          <span>Actualiser</span>
        </button>
      </div>

      <!-- Period Controls -->
      <div class="card-fintech rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div class="flex flex-wrap gap-1.5">
          @for (preset of presets; track preset.id) {
            <button
              type="button"
              (click)="applyPreset(preset.id)"
              class="rounded-xl px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer"
              [class]="
                activePreset() === preset.id
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
              "
            >
              {{ preset.label }}
            </button>
          }
        </div>

        <div class="flex flex-wrap items-center gap-2.5 text-xs">
          <div class="inline-flex items-center gap-1.5 text-slate-500 font-semibold">
            <lucide-icon [img]="CalendarIcon" class="w-3.5 h-3.5 text-indigo-500" />
            <span>Période :</span>
          </div>
          <input
            type="date"
            [(ngModel)]="fromDate"
            (change)="onCustomDateChange()"
            aria-label="Date de début"
            class="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-xs money focus:bg-white focus:border-indigo-500 focus:outline-none"
          />
          <span class="text-slate-400">au</span>
          <input
            type="date"
            [(ngModel)]="toDate"
            (change)="onCustomDateChange()"
            aria-label="Date de fin"
            class="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-xs money focus:bg-white focus:border-indigo-500 focus:outline-none"
          />
        </div>
      </div>

      @if (errorMessage()) {
        <div class="flex items-start gap-2.5 rounded-xl bg-rose-50 p-4 text-sm text-rose-700 ring-1 ring-rose-200 animate-fade-up">
          <lucide-icon [img]="AlertCircleIcon" class="w-4 h-4 mt-0.5 shrink-0" />
          <span>{{ errorMessage() }}</span>
        </div>
      }

      <!-- KPI Summary Cards -->
      @if (loading() && !summary()) {
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          @for (item of [1, 2, 3, 4]; track item) {
            <div class="card-fintech rounded-2xl p-5 space-y-3">
              <div class="h-3 w-28 rounded skeleton-shimmer"></div>
              <div class="h-7 w-36 rounded skeleton-shimmer"></div>
              <div class="h-3 w-40 rounded skeleton-shimmer"></div>
            </div>
          }
        </div>
      } @else if (summary(); as vat) {
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <!-- Total HT -->
          <div class="card-fintech card-fintech-hover rounded-2xl p-5 animate-fade-up stagger-1">
            <div class="flex items-center justify-between">
              <p class="text-xs font-semibold uppercase tracking-wider text-slate-500">Base HT facturée</p>
              <div class="h-9 w-9 rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100 flex items-center justify-center">
                <lucide-icon [img]="LandmarkIcon" class="w-4 h-4" />
              </div>
            </div>
            <p class="mt-3 font-display text-2xl font-bold text-slate-900">
              <app-animated-money [value]="vat.totalHt" [currency]="vat.currency" />
            </p>
            <p class="mt-1.5 text-xs text-slate-500 money">
              {{ vat.invoicesCount }} facture{{ vat.invoicesCount > 1 ? 's' : '' }} émise{{ vat.invoicesCount > 1 ? 's' : '' }} (hors brouillons)
            </p>
          </div>

          <!-- Total TVA -->
          <div class="card-fintech card-fintech-hover rounded-2xl p-5 animate-fade-up stagger-2">
            <div class="flex items-center justify-between">
              <p class="text-xs font-semibold uppercase tracking-wider text-slate-500">TVA collectée</p>
              <div class="h-9 w-9 rounded-xl bg-violet-50 text-violet-700 ring-1 ring-indigo-100 flex items-center justify-center">
                <lucide-icon [img]="PercentIcon" class="w-4 h-4" />
              </div>
            </div>
            <p class="mt-3 font-display text-2xl font-bold text-indigo-700">
              <app-animated-money [value]="vat.totalVat" [currency]="vat.currency" />
            </p>
            <p class="mt-1.5 text-xs text-slate-500 money">
              {{ vat.byVatRate.length }} taux de TVA ventilé{{ vat.byVatRate.length > 1 ? 's' : '' }}
            </p>
          </div>

          <!-- Timbre Fiscal -->
          <div class="card-fintech card-fintech-hover rounded-2xl p-5 animate-fade-up stagger-3">
            <div class="flex items-center justify-between">
              <p class="text-xs font-semibold uppercase tracking-wider text-slate-500">Timbre fiscal</p>
              <div class="h-9 w-9 rounded-xl bg-amber-50 text-amber-700 ring-1 ring-amber-200 flex items-center justify-center">
                <lucide-icon [img]="StampIcon" class="w-4 h-4" />
              </div>
            </div>
            <p class="mt-3 font-display text-2xl font-bold text-slate-900">
              <app-animated-money [value]="vat.totalStampDuty" [currency]="vat.currency" />
            </p>
            <p class="mt-1.5 text-xs text-slate-500 money">
              Remises accordées : {{ formatAmount(vat.totalDiscount, vat.currency) }}
            </p>
          </div>

          <!-- Total TTC & Encaissements -->
          <div class="card-fintech card-fintech-hover rounded-2xl p-5 animate-fade-up stagger-4">
            <div class="flex items-center justify-between">
              <p class="text-xs font-semibold uppercase tracking-wider text-slate-500">Total TTC &amp; Encaissé</p>
              <div class="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200 flex items-center justify-center">
                <lucide-icon [img]="WalletIcon" class="w-4 h-4" />
              </div>
            </div>
            <p class="mt-3 font-display text-2xl font-bold text-emerald-700">
              <app-animated-money [value]="vat.totalTtc" [currency]="vat.currency" />
            </p>
            <p class="mt-1.5 text-xs text-slate-500 money">
              Encaissé période : <strong class="text-emerald-700">{{ formatAmount(vat.totalCollectedInPeriod, vat.currency) }}</strong>
            </p>
          </div>
        </div>

        <!-- VAT Breakdown Table -->
        <div class="card-fintech rounded-2xl overflow-hidden">
          <div class="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 class="font-display text-base font-bold text-slate-900">
                Ventilation TVA par taux (Déclaration fiscale)
              </h2>
              <p class="text-xs text-slate-500">
                Calculée uniquement sur les factures comptabilisées (émises, partiellement payées, en retard et payées).
              </p>
            </div>
            <span class="rounded-full bg-indigo-50 px-3 py-1 font-mono text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-200/70">
              {{ vat.fromDate }} → {{ vat.toDate }}
            </span>
          </div>

          @if (vat.byVatRate.length === 0) {
            <div class="p-10 text-center text-sm text-slate-500">
              Aucune facture comptabilisée sur cette période. Sélectionnez une autre plage de dates (ex. « Cette année »).
            </div>
          } @else {
            <div class="overflow-x-auto">
              <table class="min-w-full divide-y divide-slate-200/80 text-sm">
                <thead class="bg-slate-50/80 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th class="px-6 py-3.5">Taux TVA</th>
                    <th class="px-4 py-3.5 text-right">Lignes</th>
                    <th class="px-4 py-3.5 text-right">Base HT</th>
                    <th class="px-4 py-3.5 text-right">TVA collectée</th>
                    <th class="px-4 py-3.5 text-right">Total TTC (lignes)</th>
                    <th class="px-6 py-3.5 w-44">Part TVA</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 bg-white">
                  @for (row of vat.byVatRate; track row.vatRate) {
                    <tr class="hover:bg-slate-50/70 transition-colors">
                      <td class="px-6 py-3.5">
                        <span class="inline-flex items-center rounded-lg bg-indigo-50 px-2.5 py-1 font-mono text-xs font-bold text-indigo-700 ring-1 ring-indigo-200/70">
                          {{ row.vatRate }}%
                        </span>
                      </td>
                      <td class="px-4 py-3.5 text-right text-slate-600 money">{{ row.lineCount }}</td>
                      <td class="px-4 py-3.5 text-right font-medium text-slate-900 money">
                        {{ formatAmount(row.taxableBaseHt, vat.currency) }}
                      </td>
                      <td class="px-4 py-3.5 text-right font-bold text-indigo-700 money">
                        {{ formatAmount(row.vatAmount, vat.currency) }}
                      </td>
                      <td class="px-4 py-3.5 text-right font-semibold text-slate-800 money">
                        {{ formatAmount(row.totalTtc, vat.currency) }}
                      </td>
                      <td class="px-6 py-3.5">
                        <div class="flex items-center gap-2">
                          <div class="h-2 flex-1 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              class="h-full rounded-full bg-indigo-500 transition-all duration-500"
                              [style.width.%]="vatSharePercent(row.vatAmount, vat.totalVat)"
                            ></div>
                          </div>
                          <span class="w-10 text-right font-mono text-[11px] text-slate-500">
                            {{ vatSharePercent(row.vatAmount, vat.totalVat) }}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  }
                </tbody>
                <tfoot class="bg-slate-50/90 border-t border-slate-200 text-xs font-bold text-slate-900">
                  <tr>
                    <td class="px-6 py-3.5 uppercase tracking-wider text-slate-600">Total période</td>
                    <td class="px-4 py-3.5 text-right money">—</td>
                    <td class="px-4 py-3.5 text-right money">{{ formatAmount(vat.totalHt, vat.currency) }}</td>
                    <td class="px-4 py-3.5 text-right text-indigo-700 money">{{ formatAmount(vat.totalVat, vat.currency) }}</td>
                    <td class="px-4 py-3.5 text-right money">{{ formatAmount(vat.totalTtc, vat.currency) }}</td>
                    <td class="px-6 py-3.5 text-right text-[11px] text-slate-500 font-normal">
                      + Timbre {{ formatAmount(vat.totalStampDuty, vat.currency) }}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          }
        </div>
      }

      <!-- Accounting Exports Section -->
      <div class="space-y-3">
        <div>
          <h2 class="font-display text-base font-bold text-slate-900">
            Exports Comptables Excel (CSV UTF-8)
          </h2>
          <p class="text-xs text-slate-500">
            Fichiers prêts pour Excel FR et votre expert-comptable (encodage UTF-8 BOM, séparateur point-virgule, protection anti-injection).
          </p>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <!-- Export Invoices CSV -->
          <div class="card-fintech card-fintech-hover rounded-2xl p-5 flex flex-col justify-between gap-4">
            <div class="space-y-2">
              <div class="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100 flex items-center justify-center">
                <lucide-icon [img]="ReceiptIcon" class="w-5 h-5" />
              </div>
              <h3 class="font-display text-sm font-bold text-slate-900">Journal des Factures</h3>
              <p class="text-xs text-slate-500 leading-relaxed">
                Exporte toutes les factures sur la période <span class="font-mono">{{ fromDate }} → {{ toDate }}</span> avec HT, remises, TVA, timbre, TTC et soldes.
              </p>
            </div>
            <button
              type="button"
              (click)="onExportInvoices()"
              [disabled]="exporting() !== null"
              class="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 active:scale-[0.98] disabled:opacity-50 transition-all cursor-pointer"
            >
              <lucide-icon
                [img]="exporting() === 'invoices' ? Loader2Icon : DownloadIcon"
                [class]="exporting() === 'invoices' ? 'w-4 h-4 animate-spin' : 'w-4 h-4'"
              />
              <span>{{ exporting() === 'invoices' ? 'Export en cours...' : 'Télécharger Factures (.csv)' }}</span>
            </button>
          </div>

          <!-- Export Payments CSV -->
          <div class="card-fintech card-fintech-hover rounded-2xl p-5 flex flex-col justify-between gap-4">
            <div class="space-y-2">
              <div class="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200 flex items-center justify-center">
                <lucide-icon [img]="CreditCardIcon" class="w-5 h-5" />
              </div>
              <h3 class="font-display text-sm font-bold text-slate-900">Journal des Encaissements</h3>
              <p class="text-xs text-slate-500 leading-relaxed">
                Exporte les règlements reçus sur la période <span class="font-mono">{{ fromDate }} → {{ toDate }}</span> avec modes de paiement et références bancaires.
              </p>
            </div>
            <button
              type="button"
              (click)="onExportPayments()"
              [disabled]="exporting() !== null"
              class="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 active:scale-[0.98] disabled:opacity-50 transition-all cursor-pointer"
            >
              <lucide-icon
                [img]="exporting() === 'payments' ? Loader2Icon : DownloadIcon"
                [class]="exporting() === 'payments' ? 'w-4 h-4 animate-spin' : 'w-4 h-4'"
              />
              <span>{{ exporting() === 'payments' ? 'Export en cours...' : 'Télécharger Paiements (.csv)' }}</span>
            </button>
          </div>

          <!-- Export Clients CSV -->
          <div class="card-fintech card-fintech-hover rounded-2xl p-5 flex flex-col justify-between gap-4">
            <div class="space-y-2">
              <div class="h-10 w-10 rounded-xl bg-sky-50 text-sky-600 ring-1 ring-indigo-100 flex items-center justify-center">
                <lucide-icon [img]="UsersIcon" class="w-5 h-5" />
              </div>
              <h3 class="font-display text-sm font-bold text-slate-900">Fichier Clients</h3>
              <p class="text-xs text-slate-500 leading-relaxed">
                Exporte le portefeuille clients complet du Tenant (raisons sociales, contacts, e-mails, matricules fiscaux et délais).
              </p>
            </div>
            <button
              type="button"
              (click)="onExportClients()"
              [disabled]="exporting() !== null"
              class="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 active:scale-[0.98] disabled:opacity-50 transition-all cursor-pointer"
            >
              <lucide-icon
                [img]="exporting() === 'clients' ? Loader2Icon : FileSpreadsheetIcon"
                [class]="exporting() === 'clients' ? 'w-4 h-4 animate-spin' : 'w-4 h-4'"
              />
              <span>{{ exporting() === 'clients' ? 'Export en cours...' : 'Télécharger Clients (.csv)' }}</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Client Account Statement PDF Card -->
      <div class="card-fintech rounded-2xl p-6">
        <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div class="flex items-start gap-3.5">
            <div class="h-10 w-10 rounded-xl bg-violet-50 text-violet-700 ring-1 ring-indigo-100 flex items-center justify-center shrink-0">
              <lucide-icon [img]="FileTextIcon" class="w-5 h-5" />
            </div>
            <div>
              <h2 class="font-display text-base font-bold text-slate-900">
                Relevé de Compte Client PDF (QuestPDF)
              </h2>
              <p class="mt-0.5 text-xs text-slate-500">
                Générez un relevé officiel avec votre logo, la synthèse des factures, l'historique des règlements et votre RIB.
              </p>
            </div>
          </div>

          <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <select
              [(ngModel)]="selectedClientId"
              aria-label="Sélectionner un client"
              class="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs font-medium text-slate-800 focus:bg-white focus:border-indigo-500 focus:outline-none min-w-[220px]"
            >
              <option value="">Choisir un client...</option>
              @for (client of clients(); track client.id) {
                <option [value]="client.id">{{ client.companyName }}</option>
              }
            </select>

            <label class="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer whitespace-nowrap">
              <input
                type="checkbox"
                [(ngModel)]="statementAllHistory"
                class="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>Tout l'historique</span>
            </label>

            <button
              type="button"
              (click)="onDownloadClientStatement()"
              [disabled]="!selectedClientId || downloadingStatement()"
              class="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 active:scale-[0.98] disabled:opacity-50 transition-all cursor-pointer whitespace-nowrap"
            >
              <lucide-icon
                [img]="downloadingStatement() ? Loader2Icon : DownloadIcon"
                [class]="downloadingStatement() ? 'w-4 h-4 animate-spin' : 'w-4 h-4'"
              />
              <span>{{ downloadingStatement() ? 'Génération PDF...' : 'Télécharger le Relevé PDF' }}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class AccountingPageComponent implements OnInit {
  private readonly accountingService = inject(AccountingService);
  private readonly clientsService = inject(ClientsService);
  private readonly notifications = inject(NotificationsService);

  protected readonly RefreshCwIcon = RefreshCw;
  protected readonly CalendarIcon = Calendar;
  protected readonly AlertCircleIcon = AlertCircle;
  protected readonly LandmarkIcon = Landmark;
  protected readonly PercentIcon = Percent;
  protected readonly StampIcon = Stamp;
  protected readonly WalletIcon = Wallet;
  protected readonly ReceiptIcon = Receipt;
  protected readonly CreditCardIcon = CreditCard;
  protected readonly UsersIcon = Users;
  protected readonly DownloadIcon = Download;
  protected readonly FileSpreadsheetIcon = FileSpreadsheet;
  protected readonly FileTextIcon = FileText;
  protected readonly Loader2Icon = Loader2;

  protected readonly presets: { id: PeriodPreset; label: string }[] = [
    { id: 'thisMonth', label: 'Ce mois' },
    { id: 'lastMonth', label: 'Mois dernier' },
    { id: 'thisQuarter', label: 'Ce trimestre' },
    { id: 'thisYear', label: 'Cette année' },
  ];

  protected readonly activePreset = signal<PeriodPreset>('thisYear');
  protected readonly loading = signal(false);
  protected readonly exporting = signal<'invoices' | 'payments' | 'clients' | null>(null);
  protected readonly downloadingStatement = signal(false);
  protected readonly clients = signal<Client[]>([]);
  protected readonly summary = signal<VatSummary | null>(null);
  protected readonly errorMessage = signal<string | null>(null);

  protected fromDate = '';
  protected toDate = '';
  protected selectedClientId = '';
  protected statementAllHistory = true;

  ngOnInit(): void {
    this.applyPreset('thisYear');
    this.clientsService.getClients('', 1, 100).subscribe({
      next: (res) => this.clients.set(res.items),
    });
  }

  protected applyPreset(preset: PeriodPreset): void {
    this.activePreset.set(preset);
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();

    let start: Date;
    let end: Date;

    switch (preset) {
      case 'thisMonth':
        start = new Date(year, month, 1);
        end = new Date(year, month + 1, 0);
        break;
      case 'lastMonth':
        start = new Date(year, month - 1, 1);
        end = new Date(year, month, 0);
        break;
      case 'thisQuarter': {
        const qStartMonth = Math.floor(month / 3) * 3;
        start = new Date(year, qStartMonth, 1);
        end = new Date(year, qStartMonth + 3, 0);
        break;
      }
      default:
        start = new Date(year, 0, 1);
        end = new Date(year, 11, 31);
        break;
    }

    this.fromDate = this.toIsoDate(start);
    this.toDate = this.toIsoDate(end);
    this.loadVatSummary();
  }

  protected onCustomDateChange(): void {
    this.activePreset.set('custom');
    this.loadVatSummary();
  }

  protected loadVatSummary(): void {
    if (this.fromDate && this.toDate && this.fromDate > this.toDate) {
      this.errorMessage.set('La date de début doit être antérieure ou égale à la date de fin.');
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);

    this.accountingService.getVatSummary(this.fromDate || undefined, this.toDate || undefined).subscribe({
      next: (res) => {
        this.summary.set(res);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(extractApiErrorMessage(err));
      },
    });
  }

  protected onExportInvoices(): void {
    if (this.exporting()) return;
    this.exporting.set('invoices');
    this.errorMessage.set(null);

    this.accountingService
      .exportInvoicesCsv({ fromDate: this.fromDate || undefined, toDate: this.toDate || undefined })
      .subscribe({
        next: (blob) => {
          this.exporting.set(null);
          downloadBlob(blob, `facturio-factures-${this.fileDateStamp()}.csv`);
          this.notifications.notifyLocal('Export CSV téléchargé', 'Journal des factures prêt pour Excel.');
        },
        error: (err) => {
          this.exporting.set(null);
          this.errorMessage.set(extractApiErrorMessage(err));
        },
      });
  }

  protected onExportPayments(): void {
    if (this.exporting()) return;
    this.exporting.set('payments');
    this.errorMessage.set(null);

    this.accountingService
      .exportPaymentsCsv(this.fromDate || undefined, this.toDate || undefined)
      .subscribe({
        next: (blob) => {
          this.exporting.set(null);
          downloadBlob(blob, `facturio-paiements-${this.fileDateStamp()}.csv`);
          this.notifications.notifyLocal('Export CSV téléchargé', 'Journal des encaissements prêt pour Excel.');
        },
        error: (err) => {
          this.exporting.set(null);
          this.errorMessage.set(extractApiErrorMessage(err));
        },
      });
  }

  protected onExportClients(): void {
    if (this.exporting()) return;
    this.exporting.set('clients');
    this.errorMessage.set(null);

    this.accountingService.exportClientsCsv().subscribe({
      next: (blob) => {
        this.exporting.set(null);
        downloadBlob(blob, `facturio-clients-${this.fileDateStamp()}.csv`);
        this.notifications.notifyLocal('Export CSV téléchargé', 'Référentiel clients prêt pour Excel.');
      },
      error: (err) => {
        this.exporting.set(null);
        this.errorMessage.set(extractApiErrorMessage(err));
      },
    });
  }

  protected onDownloadClientStatement(): void {
    if (!this.selectedClientId || this.downloadingStatement()) return;

    const client = this.clients().find((c) => c.id === this.selectedClientId);
    this.downloadingStatement.set(true);
    this.errorMessage.set(null);

    const from = this.statementAllHistory ? undefined : this.fromDate || undefined;
    const to = this.statementAllHistory ? undefined : this.toDate || undefined;

    this.accountingService.downloadClientStatementPdf(this.selectedClientId, from, to).subscribe({
      next: (blob) => {
        const safeName =
          (client?.companyName ?? 'Client')
            .trim()
            .replace(/[^a-zA-Z0-9\u00C0-\u024F]+/g, '-')
            .replace(/^-+|-+$/g, '') || 'Client';
        downloadBlob(blob, `Releve-${safeName}-${this.fileDateStamp()}.pdf`);
        this.downloadingStatement.set(false);
        this.notifications.notifyLocal(
          'Relevé PDF téléchargé',
          `Relevé de compte généré pour ${client?.companyName ?? 'le client'}.`,
        );
      },
      error: (err) => {
        this.downloadingStatement.set(false);
        this.errorMessage.set(extractApiErrorMessage(err));
      },
    });
  }

  protected formatAmount(amount: number, currency: string): string {
    return formatMoney(amount, currency);
  }

  protected vatSharePercent(vatAmount: number, totalVat: number): number {
    if (totalVat <= 0) return 0;
    return Math.round((vatAmount / totalVat) * 100);
  }

  private toIsoDate(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  private fileDateStamp(): string {
    return this.toIsoDate(new Date()).replaceAll('-', '');
  }
}
