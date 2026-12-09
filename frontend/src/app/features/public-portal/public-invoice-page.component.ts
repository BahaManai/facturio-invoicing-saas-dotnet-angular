import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import {
  AlertCircle,
  Building2,
  Check,
  Copy,
  Download,
  Landmark,
  LucideAngularModule,
  ShieldCheck,
} from 'lucide-angular';
import { PublicInvoice, extractApiErrorMessage } from '../../core/models/api.models';
import { PublicPortalService } from '../../core/services/public-portal.service';
import { downloadBlob, formatMoney } from '../../core/utils/format.utils';
import { FacturioLogoComponent } from '../../shared/components/facturio-logo.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';
import { ThemeToggleComponent } from '../../shared/components/theme-toggle.component';

@Component({
  selector: 'app-public-invoice-page',
  imports: [DatePipe, LucideAngularModule, StatusBadgeComponent, FacturioLogoComponent, ThemeToggleComponent],
  template: `
    <div class="min-h-screen bg-[#eef2f7] dark:bg-[#090d16] bg-[radial-gradient(ellipse_at_top,_rgba(99,102,241,0.09),_transparent_55%)] py-8 px-4 sm:px-6 lg:px-8 transition-colors">
      <div class="max-w-4xl mx-auto space-y-6 animate-fade-up">
        <!-- Brand & Trust Bar -->
        <div class="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <app-facturio-logo size="sm" theme="light" subtitle="Portail Client" />
          <div class="flex items-center gap-2">
            <span class="inline-flex items-center gap-1.5 rounded-full bg-white/80 dark:bg-slate-800/80 px-3 py-1 font-medium text-slate-600 dark:text-slate-300 ring-1 ring-slate-200/80 dark:ring-slate-700">
              <lucide-icon [img]="ShieldCheckIcon" class="w-3.5 h-3.5 text-emerald-500" />
              <span>Facture vérifiée · Accès direct</span>
            </span>
            <app-theme-toggle />
          </div>
        </div>

        @if (errorMessage()) {
          <div class="rounded-2xl bg-white p-10 shadow-sm ring-1 ring-rose-200 text-center space-y-3">
            <div class="mx-auto h-12 w-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <lucide-icon [img]="AlertCircleIcon" class="w-6 h-6" />
            </div>
            <h1 class="font-display text-lg font-bold text-slate-900">Facture introuvable</h1>
            <p class="text-sm text-slate-600">{{ errorMessage() }}</p>
          </div>
        } @else if (loading()) {
          <div class="rounded-2xl bg-white p-8 shadow-lg ring-1 ring-slate-200 space-y-4">
            <div class="h-24 w-full rounded-xl skeleton-shimmer"></div>
            <div class="h-44 w-full rounded-xl skeleton-shimmer"></div>
          </div>
        } @else if (invoice(); as inv) {
          <!-- Official Paper Sheet Document -->
          <div class="rounded-3xl bg-white dark:bg-slate-900 shadow-[0_20px_60px_-20px_rgba(15,23,42,0.18)] dark:shadow-black/50 ring-1 ring-slate-200/90 dark:ring-slate-800 overflow-hidden">
            <!-- Header -->
            <div class="p-6 sm:p-9 bg-[#0b1120] bg-ledger-grid text-white flex flex-col sm:flex-row sm:items-start sm:justify-between gap-6">
              <div class="space-y-1.5">
                @if (inv.company.logoUrl) {
                  <div class="mb-3 inline-flex items-center rounded-xl bg-white/95 px-3 py-2 shadow-xs">
                    <img
                      [src]="inv.company.logoUrl"
                      [alt]="inv.company.legalName || inv.company.name"
                      class="h-9 max-w-[160px] object-contain"
                    />
                  </div>
                }
                <div class="inline-flex items-center gap-2 text-indigo-300 text-xs font-bold uppercase tracking-wider">
                  <lucide-icon [img]="Building2Icon" class="w-4 h-4" />
                  <span>{{ inv.company.legalName || inv.company.name }}</span>
                </div>
                <p class="text-xs text-slate-300">
                  {{ inv.company.email }}
                  @if (inv.company.phone) {
                    · {{ inv.company.phone }}
                  }
                </p>
                @if (inv.company.address || inv.company.city) {
                  <p class="text-xs text-slate-400">
                    {{ formatAddress(inv.company.address, inv.company.city, inv.company.country) }}
                  </p>
                }
                @if (inv.company.taxId) {
                  <p class="text-xs font-mono text-slate-400">MF / SIRET : {{ inv.company.taxId }}</p>
                }
              </div>

              <div class="sm:text-right space-y-2">
                <div class="flex sm:justify-end items-center gap-2">
                  <p class="text-[11px] font-semibold uppercase tracking-widest text-slate-400">Facture</p>
                  @if (inv.status === 'Paid') {
                    <span class="rounded-md border-2 border-emerald-400/70 px-2 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-widest text-emerald-300 -rotate-2">
                      Payée
                    </span>
                  } @else if (inv.status === 'Overdue') {
                    <span class="rounded-md border-2 border-rose-400/70 px-2 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-widest text-rose-300 -rotate-2">
                      Échue
                    </span>
                  }
                </div>
                <p class="text-2xl font-bold font-mono tracking-tight">{{ inv.invoiceNumber }}</p>
                <div class="flex sm:justify-end">
                  <app-status-badge kind="invoice" [value]="inv.status" />
                </div>
                <button
                  type="button"
                  (click)="onDownloadPdf()"
                  [disabled]="busy()"
                  class="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 px-3.5 py-2 text-xs font-semibold text-white ring-1 ring-white/15 active:scale-[0.98] transition-all cursor-pointer"
                >
                  <lucide-icon [img]="DownloadIcon" class="w-4 h-4" />
                  <span>Télécharger le PDF</span>
                </button>
              </div>
            </div>

            <!-- Payment Status Tiles + Progress Bar -->
            <div class="p-6 sm:px-9 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-3">
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div class="rounded-xl bg-white dark:bg-slate-900 p-3.5 ring-1 ring-slate-200/80 dark:ring-slate-700/80">
                  <p class="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Montant total TTC</p>
                  <p class="mt-0.5 font-display text-lg font-bold text-slate-900 dark:text-slate-100 money">
                    {{ formatAmount(inv.totalAmount, inv.currency) }}
                  </p>
                </div>
                <div class="rounded-xl bg-emerald-50/70 dark:bg-emerald-500/10 p-3.5 ring-1 ring-emerald-200/80 dark:ring-emerald-500/25">
                  <p class="text-[11px] text-emerald-700 dark:text-emerald-300 font-medium">Déjà réglé ({{ paidPercent() }}%)</p>
                  <p class="mt-0.5 font-display text-lg font-bold text-emerald-700 dark:text-emerald-300 money">
                    {{ formatAmount(inv.amountPaid, inv.currency) }}
                  </p>
                </div>
                <div
                  class="rounded-xl p-3.5 ring-1"
                  [class]="
                    inv.remainingAmount > 0
                      ? 'bg-rose-50/70 dark:bg-rose-500/10 ring-rose-200/80 dark:ring-rose-500/25'
                      : 'bg-emerald-50/70 dark:bg-emerald-500/10 ring-emerald-200/80 dark:ring-emerald-500/25'
                  "
                >
                  <p
                    class="text-[11px] font-medium"
                    [class]="inv.remainingAmount > 0 ? 'text-rose-700 dark:text-rose-300' : 'text-emerald-700 dark:text-emerald-300'"
                  >
                    Reste à régler
                  </p>
                  <p
                    class="mt-0.5 font-display text-lg font-bold money"
                    [class]="inv.remainingAmount > 0 ? 'text-rose-700 dark:text-rose-300' : 'text-emerald-700 dark:text-emerald-300'"
                  >
                    {{ formatAmount(inv.remainingAmount, inv.currency) }}
                  </p>
                </div>
              </div>

              <div class="h-2 w-full rounded-full bg-slate-200/70 dark:bg-slate-700 overflow-hidden">
                <div
                  class="h-full rounded-full transition-all duration-700"
                  [class]="inv.remainingAmount <= 0 ? 'bg-emerald-500' : 'bg-indigo-500'"
                  [style.width.%]="paidPercent()"
                ></div>
              </div>
            </div>

            <!-- Parties & Dates -->
            <div class="p-6 sm:p-9 grid grid-cols-1 sm:grid-cols-2 gap-6 border-b border-slate-100 text-sm">
              <div>
                <p class="text-[11px] font-bold uppercase tracking-wider text-slate-400">Facturé à</p>
                <p class="mt-1 font-display font-bold text-slate-900">{{ inv.client.companyName }}</p>
                @if (inv.client.contactName) {
                  <p class="text-xs text-slate-600">{{ inv.client.contactName }}</p>
                }
                <p class="text-xs text-slate-600">{{ inv.client.email }}</p>
                @if (inv.client.taxNumber) {
                  <p class="text-xs font-mono text-slate-500 mt-0.5">MF : {{ inv.client.taxNumber }}</p>
                }
              </div>

              <div class="sm:text-right space-y-1 text-xs text-slate-600 money">
                <p>Date d'émission : <strong class="text-slate-900">{{ inv.issueDate | date: 'dd/MM/yyyy' }}</strong></p>
                <p>
                  Date d'échéance :
                  <strong [class]="inv.status === 'Overdue' ? 'text-rose-700' : 'text-slate-900'">
                    {{ inv.dueDate | date: 'dd/MM/yyyy' }}
                  </strong>
                </p>
              </div>
            </div>

            <!-- Items -->
            <div class="overflow-x-auto">
              <table class="min-w-full divide-y divide-slate-200/80 text-sm">
                <thead class="bg-slate-50/80 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th class="px-6 sm:px-9 py-3.5">Désignation</th>
                    <th class="px-4 py-3.5 text-right">Qté</th>
                    <th class="px-4 py-3.5 text-right">PU HT</th>
                    <th class="px-4 py-3.5 text-right">TVA</th>
                    <th class="px-6 sm:px-9 py-3.5 text-right">Total TTC</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  @for (item of inv.items; track item.lineOrder) {
                    <tr>
                      <td class="px-6 sm:px-9 py-4 font-medium text-slate-900">{{ item.description }}</td>
                      <td class="px-4 py-4 text-right text-slate-600 money">{{ item.quantity }} {{ item.unit }}</td>
                      <td class="px-4 py-4 text-right text-slate-600 money">{{ formatAmount(item.unitPrice, inv.currency) }}</td>
                      <td class="px-4 py-4 text-right text-slate-600 money">{{ item.vatRate }}%</td>
                      <td class="px-6 sm:px-9 py-4 text-right font-semibold text-slate-900 money">{{ formatAmount(item.lineTotal, inv.currency) }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>

            <!-- Totals & Bank Details with 1-Click Copy -->
            <div class="p-6 sm:p-9 bg-slate-50/60 dark:bg-slate-800/40 border-t border-slate-100 dark:border-slate-800 flex flex-col md:flex-row justify-between gap-6">
              <div class="space-y-4 max-w-md">
                @if (inv.company.bankDetails) {
                  <div class="rounded-2xl bg-white dark:bg-slate-900 p-4 ring-1 ring-slate-200/90 dark:ring-slate-700 shadow-2xs space-y-2">
                    <div class="flex items-center justify-between gap-2">
                      <div class="flex items-center gap-1.5 text-xs font-bold text-indigo-700 dark:text-indigo-300">
                        <lucide-icon [img]="LandmarkIcon" class="w-4 h-4" />
                        <span>Coordonnées bancaires (virement)</span>
                      </div>
                      <button
                        type="button"
                        (click)="copyBankDetails(inv.company.bankDetails)"
                        class="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer"
                        [class]="
                          copiedBank()
                            ? 'bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-indigo-50 dark:hover:bg-indigo-500/20 hover:text-indigo-700 dark:hover:text-indigo-300'
                        "
                      >
                        <lucide-icon [img]="copiedBank() ? CheckIcon : CopyIcon" class="w-3 h-3" />
                        <span>{{ copiedBank() ? 'Copié !' : 'Copier' }}</span>
                      </button>
                    </div>
                    <p class="text-xs text-slate-700 dark:text-slate-300 font-mono whitespace-pre-line leading-relaxed">
                      {{ inv.company.bankDetails }}
                    </p>
                  </div>
                }
                @if (inv.notes) {
                  <div class="text-xs text-slate-600">
                    <p class="font-bold text-slate-800">Notes</p>
                    <p class="mt-0.5 whitespace-pre-line">{{ inv.notes }}</p>
                  </div>
                }
              </div>

              <div class="w-full md:w-72 space-y-2 text-sm">
                <div class="flex justify-between text-slate-600">
                  <span>Total HT</span>
                  <span class="money font-medium text-slate-900">{{ formatAmount(inv.subtotalAmount, inv.currency) }}</span>
                </div>
                @if (inv.discountAmount > 0) {
                  <div class="flex justify-between text-emerald-700 text-xs">
                    <span>Remises</span>
                    <span class="money">-{{ formatAmount(inv.discountAmount, inv.currency) }}</span>
                  </div>
                }
                <div class="flex justify-between text-slate-600">
                  <span>TVA</span>
                  <span class="money font-medium text-slate-900">{{ formatAmount(inv.vatAmount, inv.currency) }}</span>
                </div>
                @if (inv.stampDutyAmount > 0) {
                  <div class="flex justify-between text-slate-600">
                    <span>Timbre fiscal</span>
                    <span class="money font-medium text-slate-900">{{ formatAmount(inv.stampDutyAmount, inv.currency) }}</span>
                  </div>
                }
                <div class="pt-2.5 border-t border-slate-200 flex justify-between items-baseline">
                  <span class="font-semibold text-slate-900">Net à payer TTC</span>
                  <span class="font-display text-2xl font-bold text-indigo-700 money">
                    {{ formatAmount(inv.totalAmount, inv.currency) }}
                  </span>
                </div>
              </div>
            </div>

            @if (inv.company.legalFooterNote) {
              <div class="px-6 py-4 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 text-center text-[11px] text-slate-400">
                {{ inv.company.legalFooterNote }}
              </div>
            }
          </div>
        }
      </div>
    </div>
  `,
})
export class PublicInvoicePageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly portalService = inject(PublicPortalService);

  protected readonly Building2Icon = Building2;
  protected readonly DownloadIcon = Download;
  protected readonly LandmarkIcon = Landmark;
  protected readonly ShieldCheckIcon = ShieldCheck;
  protected readonly CopyIcon = Copy;
  protected readonly CheckIcon = Check;
  protected readonly AlertCircleIcon = AlertCircle;

  protected readonly invoice = signal<PublicInvoice | null>(null);
  protected readonly loading = signal(false);
  protected readonly busy = signal(false);
  protected readonly copiedBank = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly paidPercent = computed(() => {
    const inv = this.invoice();
    if (!inv || inv.totalAmount <= 0) return 0;
    return Math.min(100, Math.round((inv.amountPaid / inv.totalAmount) * 100));
  });

  private token = '';

  ngOnInit(): void {
    this.token = this.route.snapshot.paramMap.get('token') ?? '';
    if (!this.token) {
      this.errorMessage.set('Jeton de consultation manquant.');
      return;
    }

    this.loading.set(true);
    this.portalService.getInvoice(this.token).subscribe({
      next: (res) => {
        this.invoice.set(res);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(extractApiErrorMessage(err));
      },
    });
  }

  protected onDownloadPdf(): void {
    const inv = this.invoice();
    if (!inv) return;
    this.busy.set(true);
    this.portalService.downloadInvoicePdf(this.token).subscribe({
      next: (blob) => {
        downloadBlob(blob, `${inv.invoiceNumber}.pdf`);
        this.busy.set(false);
      },
      error: (err) => {
        this.busy.set(false);
        this.errorMessage.set(extractApiErrorMessage(err));
      },
    });
  }

  protected copyBankDetails(details: string): void {
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(details);
    }
    this.copiedBank.set(true);
    setTimeout(() => this.copiedBank.set(false), 2500);
  }

  protected formatAddress(address: string | null, city: string | null, country: string | null): string {
    return [address, city, country].filter(Boolean).join(', ');
  }

  protected formatAmount(amount: number, currency: string): string {
    return formatMoney(amount, currency);
  }
}
