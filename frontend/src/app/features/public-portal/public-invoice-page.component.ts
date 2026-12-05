import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import {
  AlertCircle,
  Building2,
  Download,
  FileText,
  Landmark,
  LucideAngularModule,
} from 'lucide-angular';
import { PublicInvoice, extractApiErrorMessage } from '../../core/models/api.models';
import { PublicPortalService } from '../../core/services/public-portal.service';
import { downloadBlob, formatMoney } from '../../core/utils/format.utils';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

@Component({
  selector: 'app-public-invoice-page',
  imports: [DatePipe, LucideAngularModule, StatusBadgeComponent],
  template: `
    <div class="min-h-screen bg-slate-100 py-8 px-4 sm:px-6 lg:px-8">
      <div class="max-w-4xl mx-auto space-y-6">
        <div class="flex items-center justify-between text-xs text-slate-500">
          <div class="inline-flex items-center gap-2">
            <div class="h-7 w-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
              <lucide-icon [img]="FileTextIcon" class="w-4 h-4" />
            </div>
            <span class="font-semibold text-slate-700">Portail Client Sécurisé · Facturio</span>
          </div>
          <span>Consultation publique</span>
        </div>

        @if (errorMessage()) {
          <div class="rounded-2xl bg-white p-8 shadow-sm ring-1 ring-red-200 text-center space-y-3">
            <div class="mx-auto h-12 w-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center">
              <lucide-icon [img]="AlertCircleIcon" class="w-6 h-6" />
            </div>
            <h1 class="text-lg font-semibold text-slate-900">Facture introuvable</h1>
            <p class="text-sm text-slate-600">{{ errorMessage() }}</p>
          </div>
        } @else if (loading()) {
          <div class="rounded-2xl bg-white p-12 text-center text-sm text-slate-500 shadow-sm ring-1 ring-slate-200">
            Chargement de votre facture...
          </div>
        } @else if (invoice(); as inv) {
          <div class="rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/90 overflow-hidden">
            <!-- Header -->
            <div class="p-6 sm:p-8 bg-slate-900 text-white flex flex-col sm:flex-row sm:items-start sm:justify-between gap-6">
              <div class="space-y-1">
                <div class="inline-flex items-center gap-2 text-indigo-300 text-xs font-semibold uppercase tracking-wider">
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
                <p class="text-xs uppercase tracking-wider text-slate-400">Facture</p>
                <p class="text-2xl font-bold font-mono">{{ inv.invoiceNumber }}</p>
                <div>
                  <app-status-badge kind="invoice" [value]="inv.status" />
                </div>
                <button
                  type="button"
                  (click)="onDownloadPdf()"
                  [disabled]="busy()"
                  class="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 px-3.5 py-2 text-xs font-semibold text-white transition-colors cursor-pointer"
                >
                  <lucide-icon [img]="DownloadIcon" class="w-4 h-4" />
                  <span>Télécharger le PDF</span>
                </button>
              </div>
            </div>

            <!-- Payment Status Strip -->
            <div class="p-6 border-b border-slate-100 bg-slate-50 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <p class="text-xs text-slate-500">Montant total TTC</p>
                <p class="text-lg font-bold text-slate-900">{{ formatAmount(inv.totalAmount, inv.currency) }}</p>
              </div>
              <div>
                <p class="text-xs text-slate-500">Déjà réglé ({{ paidPercent() }}%)</p>
                <p class="text-lg font-bold text-emerald-700">{{ formatAmount(inv.amountPaid, inv.currency) }}</p>
              </div>
              <div class="sm:text-right">
                <p class="text-xs text-slate-500">Reste à régler</p>
                <p
                  class="text-lg font-bold"
                  [class]="inv.remainingAmount > 0 ? 'text-rose-700' : 'text-emerald-700'"
                >
                  {{ formatAmount(inv.remainingAmount, inv.currency) }}
                </p>
              </div>
            </div>

            <!-- Parties & Dates -->
            <div class="p-6 sm:p-8 grid grid-cols-1 sm:grid-cols-2 gap-6 border-b border-slate-100 text-sm">
              <div>
                <p class="text-xs font-semibold uppercase tracking-wider text-slate-400">Facturé à</p>
                <p class="mt-1 font-semibold text-slate-900">{{ inv.client.companyName }}</p>
                @if (inv.client.contactName) {
                  <p class="text-xs text-slate-600">{{ inv.client.contactName }}</p>
                }
                <p class="text-xs text-slate-600">{{ inv.client.email }}</p>
                @if (inv.client.taxNumber) {
                  <p class="text-xs font-mono text-slate-500 mt-0.5">MF : {{ inv.client.taxNumber }}</p>
                }
              </div>

              <div class="sm:text-right space-y-1 text-xs text-slate-600">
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
              <table class="min-w-full divide-y divide-slate-200 text-sm">
                <thead class="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th class="px-6 py-3.5">Désignation</th>
                    <th class="px-4 py-3.5 text-right">Qté</th>
                    <th class="px-4 py-3.5 text-right">PU HT</th>
                    <th class="px-4 py-3.5 text-right">TVA</th>
                    <th class="px-6 py-3.5 text-right">Total TTC</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  @for (item of inv.items; track item.lineOrder) {
                    <tr>
                      <td class="px-6 py-3.5 font-medium text-slate-900">{{ item.description }}</td>
                      <td class="px-4 py-3.5 text-right text-slate-600">{{ item.quantity }} {{ item.unit }}</td>
                      <td class="px-4 py-3.5 text-right text-slate-600">{{ formatAmount(item.unitPrice, inv.currency) }}</td>
                      <td class="px-4 py-3.5 text-right text-slate-600">{{ item.vatRate }}%</td>
                      <td class="px-6 py-3.5 text-right font-semibold text-slate-900">{{ formatAmount(item.lineTotal, inv.currency) }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>

            <!-- Totals & Bank Details -->
            <div class="p-6 sm:p-8 bg-slate-50/60 border-t border-slate-100 flex flex-col md:flex-row justify-between gap-6">
              <div class="space-y-4 max-w-md">
                @if (inv.company.bankDetails) {
                  <div class="rounded-xl bg-white p-4 ring-1 ring-slate-200 space-y-1">
                    <div class="flex items-center gap-1.5 text-xs font-semibold text-indigo-700">
                      <lucide-icon [img]="LandmarkIcon" class="w-4 h-4" />
                      <span>Coordonnées bancaires pour virement</span>
                    </div>
                    <p class="text-xs text-slate-700 font-mono whitespace-pre-line">
                      {{ inv.company.bankDetails }}
                    </p>
                  </div>
                }
                @if (inv.notes) {
                  <div class="text-xs text-slate-600">
                    <p class="font-semibold text-slate-800">Notes</p>
                    <p class="mt-0.5 whitespace-pre-line">{{ inv.notes }}</p>
                  </div>
                }
              </div>

              <div class="w-full md:w-72 space-y-2 text-sm">
                <div class="flex justify-between text-slate-600">
                  <span>Total HT</span>
                  <span>{{ formatAmount(inv.subtotalAmount, inv.currency) }}</span>
                </div>
                @if (inv.discountAmount > 0) {
                  <div class="flex justify-between text-emerald-700 text-xs">
                    <span>Remises</span>
                    <span>-{{ formatAmount(inv.discountAmount, inv.currency) }}</span>
                  </div>
                }
                <div class="flex justify-between text-slate-600">
                  <span>TVA</span>
                  <span>{{ formatAmount(inv.vatAmount, inv.currency) }}</span>
                </div>
                @if (inv.stampDutyAmount > 0) {
                  <div class="flex justify-between text-slate-600">
                    <span>Timbre fiscal</span>
                    <span>{{ formatAmount(inv.stampDutyAmount, inv.currency) }}</span>
                  </div>
                }
                <div class="pt-2 border-t border-slate-200 flex justify-between items-baseline">
                  <span class="font-semibold text-slate-900">Net à payer TTC</span>
                  <span class="text-xl font-bold text-indigo-700">{{ formatAmount(inv.totalAmount, inv.currency) }}</span>
                </div>
              </div>
            </div>

            @if (inv.company.legalFooterNote) {
              <div class="px-6 py-4 bg-white border-t border-slate-100 text-center text-[11px] text-slate-400">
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

  protected readonly FileTextIcon = FileText;
  protected readonly Building2Icon = Building2;
  protected readonly DownloadIcon = Download;
  protected readonly LandmarkIcon = Landmark;
  protected readonly AlertCircleIcon = AlertCircle;

  protected readonly invoice = signal<PublicInvoice | null>(null);
  protected readonly loading = signal(false);
  protected readonly busy = signal(false);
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

  protected formatAddress(address: string | null, city: string | null, country: string | null): string {
    return [address, city, country].filter(Boolean).join(', ');
  }

  protected formatAmount(amount: number, currency: string): string {
    return formatMoney(amount, currency);
  }
}
