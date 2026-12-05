import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Download,
  FileText,
  LucideAngularModule,
  XCircle,
} from 'lucide-angular';
import { PublicQuote, extractApiErrorMessage } from '../../core/models/api.models';
import { PublicPortalService } from '../../core/services/public-portal.service';
import { downloadBlob, formatMoney } from '../../core/utils/format.utils';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

@Component({
  selector: 'app-public-quote-page',
  imports: [FormsModule, DatePipe, LucideAngularModule, StatusBadgeComponent],
  template: `
    <div class="min-h-screen bg-slate-100 py-8 px-4 sm:px-6 lg:px-8">
      <div class="max-w-4xl mx-auto space-y-6">
        <!-- Brand strip -->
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
            <h1 class="text-lg font-semibold text-slate-900">Lien invalide ou expiré</h1>
            <p class="text-sm text-slate-600">{{ errorMessage() }}</p>
          </div>
        } @else if (loading()) {
          <div class="rounded-2xl bg-white p-12 text-center text-sm text-slate-500 shadow-sm ring-1 ring-slate-200">
            Chargement de votre devis...
          </div>
        } @else if (quote(); as q) {
          <!-- Decision feedback banner -->
          @if (responseFeedback()) {
            <div class="rounded-2xl bg-emerald-50 p-4 ring-1 ring-emerald-200 flex items-center gap-3 text-sm text-emerald-900">
              <lucide-icon [img]="CheckCircle2Icon" class="w-5 h-5 text-emerald-600 shrink-0" />
              <span>{{ responseFeedback() }}</span>
            </div>
          }

          <!-- Document card -->
          <div class="rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/90 overflow-hidden">
            <!-- Header -->
            <div class="p-6 sm:p-8 bg-slate-900 text-white flex flex-col sm:flex-row sm:items-start sm:justify-between gap-6">
              <div class="space-y-1">
                <div class="inline-flex items-center gap-2 text-indigo-300 text-xs font-semibold uppercase tracking-wider">
                  <lucide-icon [img]="Building2Icon" class="w-4 h-4" />
                  <span>{{ q.company.legalName || q.company.name }}</span>
                </div>
                <p class="text-xs text-slate-300">
                  {{ q.company.email }}
                  @if (q.company.phone) {
                    · {{ q.company.phone }}
                  }
                </p>
                @if (q.company.address || q.company.city) {
                  <p class="text-xs text-slate-400">
                    {{ formatAddress(q.company.address, q.company.city, q.company.country) }}
                  </p>
                }
                @if (q.company.taxId) {
                  <p class="text-xs font-mono text-slate-400">MF / SIRET : {{ q.company.taxId }}</p>
                }
              </div>

              <div class="sm:text-right space-y-2">
                <p class="text-xs uppercase tracking-wider text-slate-400">Devis commercial</p>
                <p class="text-2xl font-bold font-mono">{{ q.quoteNumber }}</p>
                <div>
                  <app-status-badge kind="quote" [value]="q.status" />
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

            <!-- Parties & Dates -->
            <div class="p-6 sm:p-8 grid grid-cols-1 sm:grid-cols-2 gap-6 border-b border-slate-100 bg-slate-50/50 text-sm">
              <div>
                <p class="text-xs font-semibold uppercase tracking-wider text-slate-400">Destinataire</p>
                <p class="mt-1 font-semibold text-slate-900">{{ q.client.companyName }}</p>
                @if (q.client.contactName) {
                  <p class="text-xs text-slate-600">À l'attention de {{ q.client.contactName }}</p>
                }
                <p class="text-xs text-slate-600">{{ q.client.email }}</p>
                @if (q.client.taxNumber) {
                  <p class="text-xs font-mono text-slate-500 mt-0.5">MF : {{ q.client.taxNumber }}</p>
                }
              </div>

              <div class="sm:text-right space-y-1 text-xs text-slate-600">
                <p>Date d'émission : <strong class="text-slate-900">{{ q.issueDate | date: 'dd/MM/yyyy' }}</strong></p>
                <p>Valide jusqu'au : <strong class="text-slate-900">{{ q.validUntil | date: 'dd/MM/yyyy' }}</strong></p>
                @if (q.acceptedAt) {
                  <p class="text-emerald-700 font-semibold pt-1">
                    Signé le {{ q.acceptedAt | date: 'dd/MM/yyyy HH:mm' }}
                    @if (q.acceptedByName) {
                      par {{ q.acceptedByName }}
                    }
                  </p>
                }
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
                  @for (item of q.items; track item.lineOrder) {
                    <tr>
                      <td class="px-6 py-3.5 font-medium text-slate-900">{{ item.description }}</td>
                      <td class="px-4 py-3.5 text-right text-slate-600">{{ item.quantity }} {{ item.unit }}</td>
                      <td class="px-4 py-3.5 text-right text-slate-600">{{ formatAmount(item.unitPrice, q.currency) }}</td>
                      <td class="px-4 py-3.5 text-right text-slate-600">{{ item.vatRate }}%</td>
                      <td class="px-6 py-3.5 text-right font-semibold text-slate-900">{{ formatAmount(item.lineTotal, q.currency) }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>

            <!-- Totals -->
            <div class="p-6 sm:p-8 bg-slate-50/60 border-t border-slate-100 flex flex-col md:flex-row justify-between gap-6">
              <div class="space-y-3 text-xs text-slate-600 max-w-md">
                @if (q.notes) {
                  <div>
                    <p class="font-semibold text-slate-800">Notes</p>
                    <p class="mt-0.5 whitespace-pre-line">{{ q.notes }}</p>
                  </div>
                }
                @if (q.termsAndConditions) {
                  <div>
                    <p class="font-semibold text-slate-800">Conditions</p>
                    <p class="mt-0.5 whitespace-pre-line">{{ q.termsAndConditions }}</p>
                  </div>
                }
              </div>

              <div class="w-full md:w-72 space-y-2 text-sm">
                <div class="flex justify-between text-slate-600">
                  <span>Total HT</span>
                  <span>{{ formatAmount(q.subtotalAmount, q.currency) }}</span>
                </div>
                @if (q.discountAmount > 0) {
                  <div class="flex justify-between text-emerald-700 text-xs">
                    <span>Remises</span>
                    <span>-{{ formatAmount(q.discountAmount, q.currency) }}</span>
                  </div>
                }
                <div class="flex justify-between text-slate-600">
                  <span>TVA</span>
                  <span>{{ formatAmount(q.vatAmount, q.currency) }}</span>
                </div>
                <div class="pt-2 border-t border-slate-200 flex justify-between items-baseline">
                  <span class="font-semibold text-slate-900">Total TTC</span>
                  <span class="text-xl font-bold text-indigo-700">{{ formatAmount(q.totalAmount, q.currency) }}</span>
                </div>
              </div>
            </div>

            <!-- Client Decision Panel -->
            @if (q.canRespond) {
              <div class="p-6 sm:p-8 border-t border-indigo-100 bg-indigo-50/60 space-y-4">
                <div>
                  <h2 class="text-base font-semibold text-slate-900">Votre décision sur ce devis</h2>
                  <p class="text-xs text-slate-600">
                    Validez ou refusez directement en ligne. {{ q.company.name }} sera notifié en temps réel.
                  </p>
                </div>

                <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <input
                    type="text"
                    [(ngModel)]="signerName"
                    placeholder="Votre nom et prénom (signataire)"
                    class="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <button
                    type="button"
                    (click)="onRespond(true)"
                    [disabled]="busy()"
                    class="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                  >
                    <lucide-icon [img]="CheckCircle2Icon" class="w-4 h-4" />
                    <span>Accepter ce devis</span>
                  </button>
                  <button
                    type="button"
                    (click)="onRespond(false)"
                    [disabled]="busy()"
                    class="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-300 bg-white px-4 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                  >
                    <lucide-icon [img]="XCircleIcon" class="w-4 h-4" />
                    <span>Refuser</span>
                  </button>
                </div>
              </div>
            }

            @if (q.company.legalFooterNote) {
              <div class="px-6 py-4 bg-white border-t border-slate-100 text-center text-[11px] text-slate-400">
                {{ q.company.legalFooterNote }}
              </div>
            }
          </div>
        }
      </div>
    </div>
  `,
})
export class PublicQuotePageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly portalService = inject(PublicPortalService);

  protected readonly FileTextIcon = FileText;
  protected readonly Building2Icon = Building2;
  protected readonly DownloadIcon = Download;
  protected readonly CheckCircle2Icon = CheckCircle2;
  protected readonly XCircleIcon = XCircle;
  protected readonly AlertCircleIcon = AlertCircle;

  protected readonly quote = signal<PublicQuote | null>(null);
  protected readonly loading = signal(false);
  protected readonly busy = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly responseFeedback = signal<string | null>(null);

  protected signerName = '';
  private token = '';

  ngOnInit(): void {
    this.token = this.route.snapshot.paramMap.get('token') ?? '';
    if (!this.token) {
      this.errorMessage.set('Jeton de consultation manquant.');
      return;
    }

    this.loading.set(true);
    this.portalService.getQuote(this.token).subscribe({
      next: (res) => {
        this.quote.set(res);
        this.signerName = res.client.contactName ?? '';
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(extractApiErrorMessage(err));
      },
    });
  }

  protected onDownloadPdf(): void {
    const q = this.quote();
    if (!q) return;
    this.busy.set(true);
    this.portalService.downloadQuotePdf(this.token).subscribe({
      next: (blob) => {
        downloadBlob(blob, `${q.quoteNumber}.pdf`);
        this.busy.set(false);
      },
      error: (err) => {
        this.busy.set(false);
        this.errorMessage.set(extractApiErrorMessage(err));
      },
    });
  }

  protected onRespond(accept: boolean): void {
    this.busy.set(true);
    const call$ = accept
      ? this.portalService.acceptQuote(this.token, this.signerName.trim() || undefined)
      : this.portalService.rejectQuote(this.token, this.signerName.trim() || undefined);

    call$.subscribe({
      next: (updated) => {
        this.quote.set(updated);
        this.busy.set(false);
        this.responseFeedback.set(
          accept
            ? `Merci ! Le devis ${updated.quoteNumber} a bien été accepté et transmis à ${updated.company.name}.`
            : `Votre refus pour le devis ${updated.quoteNumber} a été enregistré.`,
        );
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
