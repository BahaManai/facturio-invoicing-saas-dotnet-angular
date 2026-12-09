import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Download,
  LucideAngularModule,
  ShieldCheck,
  XCircle,
} from 'lucide-angular';
import { PublicQuote, extractApiErrorMessage } from '../../core/models/api.models';
import { PublicPortalService } from '../../core/services/public-portal.service';
import { downloadBlob, formatMoney } from '../../core/utils/format.utils';
import { FacturioLogoComponent } from '../../shared/components/facturio-logo.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';
import { ThemeToggleComponent } from '../../shared/components/theme-toggle.component';

@Component({
  selector: 'app-public-quote-page',
  imports: [
    FormsModule,
    DatePipe,
    LucideAngularModule,
    StatusBadgeComponent,
    FacturioLogoComponent,
    ThemeToggleComponent,
  ],
  template: `
    <div class="min-h-screen bg-[#eef2f7] dark:bg-[#090d16] bg-[radial-gradient(ellipse_at_top,_rgba(99,102,241,0.09),_transparent_55%)] py-8 px-4 sm:px-6 lg:px-8 transition-colors">
      <div class="max-w-4xl mx-auto space-y-6 animate-fade-up">
        <!-- Brand & Trust Bar -->
        <div class="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <app-facturio-logo size="sm" theme="light" subtitle="Portail Client" />
          <div class="flex items-center gap-2">
            <span class="inline-flex items-center gap-1.5 rounded-full bg-white/80 dark:bg-slate-800/80 px-3 py-1 font-medium text-slate-600 dark:text-slate-300 ring-1 ring-slate-200/80 dark:ring-slate-700">
              <lucide-icon [img]="ShieldCheckIcon" class="w-3.5 h-3.5 text-emerald-500" />
              <span>Lien chiffré · Accès direct</span>
            </span>
            <app-theme-toggle />
          </div>
        </div>

        @if (errorMessage()) {
          <div class="rounded-2xl bg-white p-10 shadow-sm ring-1 ring-rose-200 text-center space-y-3">
            <div class="mx-auto h-12 w-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <lucide-icon [img]="AlertCircleIcon" class="w-6 h-6" />
            </div>
            <h1 class="font-display text-lg font-bold text-slate-900">Lien invalide ou expiré</h1>
            <p class="text-sm text-slate-600">{{ errorMessage() }}</p>
          </div>
        } @else if (loading()) {
          <div class="rounded-2xl bg-white p-8 shadow-lg ring-1 ring-slate-200 space-y-4">
            <div class="h-24 w-full rounded-xl skeleton-shimmer"></div>
            <div class="h-44 w-full rounded-xl skeleton-shimmer"></div>
          </div>
        } @else if (quote(); as q) {
          <!-- Animated SVG Checkmark Confirmation Banner -->
          @if (responseFeedback()) {
            <div class="rounded-2xl bg-white p-5 shadow-md ring-1 ring-emerald-200 flex items-center gap-4 animate-fade-up">
              <div class="h-11 w-11 rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200 flex items-center justify-center shrink-0">
                <svg viewBox="0 0 28 28" fill="none" class="w-6 h-6" aria-hidden="true">
                  <path
                    d="M6.5 14.5l5 5 10-11"
                    stroke="currentColor"
                    stroke-width="2.6"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    class="animate-check-draw"
                  />
                </svg>
              </div>
              <div>
                <p class="font-display text-sm font-bold text-emerald-900">Décision enregistrée</p>
                <p class="text-xs text-emerald-800 mt-0.5">{{ responseFeedback() }}</p>
              </div>
            </div>
          }

          <!-- Official Paper Sheet Document -->
          <div class="relative rounded-3xl bg-white dark:bg-slate-900 shadow-[0_20px_60px_-20px_rgba(15,23,42,0.18)] dark:shadow-black/50 ring-1 ring-slate-200/90 dark:ring-slate-800 overflow-hidden">
            <!-- Header -->
            <div class="relative p-6 sm:p-9 bg-[#0b1120] bg-ledger-grid text-white flex flex-col sm:flex-row sm:items-start sm:justify-between gap-6">
              <div class="space-y-1.5">
                @if (q.company.logoUrl) {
                  <div class="mb-3 inline-flex items-center rounded-xl bg-white/95 px-3 py-2 shadow-xs">
                    <img
                      [src]="q.company.logoUrl"
                      [alt]="q.company.legalName || q.company.name"
                      class="h-9 max-w-[160px] object-contain"
                    />
                  </div>
                }
                <div class="inline-flex items-center gap-2 text-indigo-300 text-xs font-bold uppercase tracking-wider">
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
                <div class="flex sm:justify-end items-center gap-2">
                  <p class="text-[11px] font-semibold uppercase tracking-widest text-slate-400">
                    Devis commercial
                  </p>
                  @if (q.status === 'Accepted' || q.status === 'Converted') {
                    <span class="rounded-md border-2 border-emerald-400/70 px-2 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-widest text-emerald-300 -rotate-2">
                      Accepté
                    </span>
                  } @else if (q.status === 'Rejected') {
                    <span class="rounded-md border-2 border-rose-400/70 px-2 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-widest text-rose-300 -rotate-2">
                      Refusé
                    </span>
                  }
                </div>
                <p class="text-2xl font-bold font-mono tracking-tight">{{ q.quoteNumber }}</p>
                <div class="flex sm:justify-end">
                  <app-status-badge kind="quote" [value]="q.status" />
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

            <!-- Parties & Dates -->
            <div class="p-6 sm:p-9 grid grid-cols-1 sm:grid-cols-2 gap-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-sm">
              <div>
                <p class="text-[11px] font-bold uppercase tracking-wider text-slate-400">Destinataire</p>
                <p class="mt-1 font-display font-bold text-slate-900 dark:text-slate-100">{{ q.client.companyName }}</p>
                @if (q.client.contactName) {
                  <p class="text-xs text-slate-600 dark:text-slate-400">À l'attention de {{ q.client.contactName }}</p>
                }
                <p class="text-xs text-slate-600 dark:text-slate-400">{{ q.client.email }}</p>
                @if (q.client.taxNumber) {
                  <p class="text-xs font-mono text-slate-500 dark:text-slate-400 mt-0.5">MF : {{ q.client.taxNumber }}</p>
                }
              </div>

              <div class="sm:text-right space-y-1 text-xs text-slate-600 dark:text-slate-400 money">
                <p>Date d'émission : <strong class="text-slate-900 dark:text-slate-100">{{ q.issueDate | date: 'dd/MM/yyyy' }}</strong></p>
                <p>Valide jusqu'au : <strong class="text-slate-900 dark:text-slate-100">{{ q.validUntil | date: 'dd/MM/yyyy' }}</strong></p>
                @if (q.acceptedAt) {
                  <p class="inline-flex items-center gap-1 text-emerald-700 font-semibold pt-1.5">
                    <lucide-icon [img]="CheckCircle2Icon" class="w-3.5 h-3.5" />
                    <span>
                      Signé le {{ q.acceptedAt | date: 'dd/MM/yyyy HH:mm' }}
                      @if (q.acceptedByName) {
                        par {{ q.acceptedByName }}
                      }
                    </span>
                  </p>
                }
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
                  @for (item of q.items; track item.lineOrder) {
                    <tr>
                      <td class="px-6 sm:px-9 py-4 font-medium text-slate-900">{{ item.description }}</td>
                      <td class="px-4 py-4 text-right text-slate-600 money">{{ item.quantity }} {{ item.unit }}</td>
                      <td class="px-4 py-4 text-right text-slate-600 money">{{ formatAmount(item.unitPrice, q.currency) }}</td>
                      <td class="px-4 py-4 text-right text-slate-600 money">{{ item.vatRate }}%</td>
                      <td class="px-6 sm:px-9 py-4 text-right font-semibold text-slate-900 money">{{ formatAmount(item.lineTotal, q.currency) }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>

            <!-- Totals -->
            <div class="p-6 sm:p-9 bg-slate-50/60 dark:bg-slate-800/40 border-t border-slate-100 dark:border-slate-800 flex flex-col md:flex-row justify-between gap-6">
              <div class="space-y-3 text-xs text-slate-600 max-w-md">
                @if (q.notes) {
                  <div>
                    <p class="font-bold text-slate-800">Notes</p>
                    <p class="mt-0.5 whitespace-pre-line">{{ q.notes }}</p>
                  </div>
                }
                @if (q.termsAndConditions) {
                  <div>
                    <p class="font-bold text-slate-800">Conditions</p>
                    <p class="mt-0.5 whitespace-pre-line">{{ q.termsAndConditions }}</p>
                  </div>
                }
              </div>

              <div class="w-full md:w-72 space-y-2 text-sm">
                <div class="flex justify-between text-slate-600">
                  <span>Total HT</span>
                  <span class="money font-medium text-slate-900">{{ formatAmount(q.subtotalAmount, q.currency) }}</span>
                </div>
                @if (q.discountAmount > 0) {
                  <div class="flex justify-between text-emerald-700 text-xs">
                    <span>Remises</span>
                    <span class="money">-{{ formatAmount(q.discountAmount, q.currency) }}</span>
                  </div>
                }
                <div class="flex justify-between text-slate-600">
                  <span>TVA</span>
                  <span class="money font-medium text-slate-900">{{ formatAmount(q.vatAmount, q.currency) }}</span>
                </div>
                <div class="pt-2.5 border-t border-slate-200 flex justify-between items-baseline">
                  <span class="font-semibold text-slate-900">Net à payer TTC</span>
                  <span class="font-display text-2xl font-bold text-indigo-700 money">
                    {{ formatAmount(q.totalAmount, q.currency) }}
                  </span>
                </div>
              </div>
            </div>

            <!-- Client Decision Panel -->
            @if (q.canRespond) {
              <div class="p-6 sm:p-9 border-t border-indigo-100 dark:border-indigo-500/20 bg-gradient-to-r from-indigo-50/80 via-white to-emerald-50/60 dark:from-indigo-950/40 dark:via-slate-900 dark:to-emerald-950/30 space-y-4">
                <div>
                  <h2 class="font-display text-base font-bold text-slate-900 dark:text-white">
                    Valider ce devis en ligne
                  </h2>
                  <p class="text-xs text-slate-600 dark:text-slate-400">
                    Votre réponse est transmise instantanément et de façon sécurisée à {{ q.company.name }}.
                  </p>
                </div>

                <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <input
                    type="text"
                    [(ngModel)]="signerName"
                    placeholder="Votre nom et prénom (signataire)"
                    class="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm shadow-2xs focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
                  />
                  <button
                    type="button"
                    (click)="onRespond(true)"
                    [disabled]="busy()"
                    class="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-50 transition-all cursor-pointer"
                  >
                    <lucide-icon [img]="CheckCircle2Icon" class="w-4 h-4" />
                    <span>Accepter ce devis</span>
                  </button>
                  <button
                    type="button"
                    (click)="onRespond(false)"
                    [disabled]="busy()"
                    class="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50 transition-all cursor-pointer"
                  >
                    <lucide-icon [img]="XCircleIcon" class="w-4 h-4" />
                    <span>Refuser</span>
                  </button>
                </div>
              </div>
            }

            @if (q.company.legalFooterNote) {
              <div class="px-6 py-4 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 text-center text-[11px] text-slate-400">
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

  protected readonly Building2Icon = Building2;
  protected readonly DownloadIcon = Download;
  protected readonly CheckCircle2Icon = CheckCircle2;
  protected readonly XCircleIcon = XCircle;
  protected readonly ShieldCheckIcon = ShieldCheck;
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
