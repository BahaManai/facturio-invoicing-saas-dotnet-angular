import { DatePipe } from '@angular/common';
import { Component, OnInit, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRightLeft,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  LucideAngularModule,
  Pencil,
  Receipt,
  Send,
  XCircle,
} from 'lucide-angular';
import { QuoteDetail, extractApiErrorMessage } from '../../core/models/api.models';
import { NotificationsService } from '../../core/services/notifications.service';
import { QuotesService } from '../../core/services/quotes.service';
import { downloadBlob, formatMoney } from '../../core/utils/format.utils';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

@Component({
  selector: 'app-quote-detail',
  imports: [RouterLink, FormsModule, DatePipe, LucideAngularModule, StatusBadgeComponent],
  template: `
    <div class="max-w-5xl mx-auto space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <a
          routerLink="/app/quotes"
          class="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-500"
        >
          <lucide-icon [img]="ArrowLeftIcon" class="w-3.5 h-3.5" />
          <span>Retour à la liste des devis</span>
        </a>
      </div>

      @if (errorMessage()) {
        <div class="flex items-start gap-2.5 rounded-xl bg-red-50 p-4 text-sm text-red-700 ring-1 ring-red-200">
          <lucide-icon [img]="AlertCircleIcon" class="w-4 h-4 mt-0.5 shrink-0" />
          <span>{{ errorMessage() }}</span>
        </div>
      }

      @if (loading()) {
        <div class="rounded-2xl bg-white p-10 text-center text-sm text-slate-500 ring-1 ring-slate-200/80">
          Chargement du devis...
        </div>
      } @else if (quote(); as q) {
        <!-- Header & Action bar -->
        <div class="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200/80 space-y-5">
          <div class="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
            <div>
              <div class="flex flex-wrap items-center gap-2.5">
                <h1 class="text-2xl font-bold font-mono tracking-tight text-slate-900">
                  {{ q.quoteNumber }}
                </h1>
                <app-status-badge kind="quote" [value]="q.status" />
              </div>
              <p class="mt-1.5 text-sm text-slate-600">
                Client : <strong class="text-slate-900">{{ q.clientName }}</strong>
                ({{ q.clientEmail }})
              </p>
              <p class="mt-0.5 text-xs text-slate-500">
                Émis le {{ q.issueDate | date: 'dd/MM/yyyy' }} · Valide jusqu'au {{ q.validUntil | date: 'dd/MM/yyyy' }}
              </p>
              @if (q.acceptedAt) {
                <p class="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200">
                  <lucide-icon [img]="CheckCircle2Icon" class="w-3.5 h-3.5" />
                  <span>
                    Accepté le {{ q.acceptedAt | date: 'dd/MM/yyyy HH:mm' }}
                    @if (q.acceptedByName) {
                      par {{ q.acceptedByName }}
                    }
                  </span>
                </p>
              }
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <button
                type="button"
                (click)="onDownloadPdf()"
                [disabled]="busy()"
                class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
              >
                <lucide-icon [img]="DownloadIcon" class="w-4 h-4" />
                <span>Télécharger PDF</span>
              </button>

              @if (q.status === 'Draft') {
                <a
                  [routerLink]="['/app/quotes', q.id, 'edit']"
                  class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <lucide-icon [img]="PencilIcon" class="w-4 h-4" />
                  <span>Modifier</span>
                </a>
                <button
                  type="button"
                  (click)="onSend()"
                  [disabled]="busy()"
                  class="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                >
                  <lucide-icon [img]="SendIcon" class="w-4 h-4" />
                  <span>Envoyer au client (PDF + Portail)</span>
                </button>
              }

              @if (q.publicToken) {
                <button
                  type="button"
                  (click)="copyPortalLink(q.publicToken)"
                  class="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                >
                  <lucide-icon [img]="CopyIcon" class="w-4 h-4" />
                  <span>{{ copiedLink() ? 'Lien copié !' : 'Copier lien Portail' }}</span>
                </button>
                <a
                  [href]="portalUrl(q.publicToken)"
                  target="_blank"
                  rel="noopener"
                  title="Ouvrir le Portail Client dans un nouvel onglet"
                  class="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  <lucide-icon [img]="ExternalLinkIcon" class="w-3.5 h-3.5" />
                  <span>Portail</span>
                </a>
              }
            </div>
          </div>

          <!-- Sent status workflow -->
          @if (q.status === 'Sent') {
            <div class="rounded-xl bg-blue-50/70 p-4 ring-1 ring-blue-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div class="text-xs text-blue-900 space-y-0.5">
                <p class="font-semibold">En attente de décision client</p>
                <p>Le client peut signer via le lien Portail Client, ou vous pouvez enregistrer sa réponse ici.</p>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  [(ngModel)]="acceptedByName"
                  placeholder="Nom du signataire (optionnel)"
                  class="rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="button"
                  (click)="onAccept()"
                  [disabled]="busy()"
                  class="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                >
                  <lucide-icon [img]="CheckCircle2Icon" class="w-3.5 h-3.5" />
                  <span>Marquer Accepté</span>
                </button>
                <button
                  type="button"
                  (click)="onReject()"
                  [disabled]="busy()"
                  class="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                >
                  <lucide-icon [img]="XCircleIcon" class="w-3.5 h-3.5" />
                  <span>Refuser</span>
                </button>
              </div>
            </div>
          }

          <!-- Accepted → Convert to invoice -->
          @if (q.status === 'Accepted' && !q.convertedInvoiceId) {
            <div class="rounded-xl bg-emerald-50 p-4 ring-1 ring-emerald-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div class="space-y-1">
                <p class="text-sm font-semibold text-emerald-900">Devis accepté — prêt à facturer</p>
                <label class="inline-flex items-center gap-2 text-xs text-emerald-800 cursor-pointer">
                  <input
                    type="checkbox"
                    [(ngModel)]="issueImmediatelyOnConvert"
                    class="h-4 w-4 rounded border-emerald-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Émettre et verrouiller la facture immédiatement (FAC-YYYY-NNNN)</span>
                </label>
              </div>
              <button
                type="button"
                (click)="onConvertToInvoice()"
                [disabled]="busy()"
                class="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50 cursor-pointer shrink-0"
              >
                <lucide-icon [img]="ArrowRightLeftIcon" class="w-4 h-4" />
                <span>Convertir en facture</span>
              </button>
            </div>
          }

          <!-- Converted banner -->
          @if (q.convertedInvoiceId) {
            <div class="rounded-xl bg-indigo-50 p-4 ring-1 ring-indigo-200 flex items-center justify-between gap-3">
              <p class="text-sm font-medium text-indigo-900">
                Ce devis a déjà été converti en facture.
              </p>
              <a
                [routerLink]="['/app/invoices', q.convertedInvoiceId]"
                class="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <lucide-icon [img]="ReceiptIcon" class="w-4 h-4" />
                <span>Voir la facture</span>
              </a>
            </div>
          }
        </div>

        <!-- Line items table -->
        <div class="rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/80 overflow-hidden">
          <div class="overflow-x-auto">
            <table class="min-w-full divide-y divide-slate-200 text-sm">
              <thead class="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th class="px-5 py-3.5">#</th>
                  <th class="px-5 py-3.5">Désignation</th>
                  <th class="px-5 py-3.5 text-right">Qté</th>
                  <th class="px-5 py-3.5 text-right">PU HT</th>
                  <th class="px-5 py-3.5 text-right">Remise</th>
                  <th class="px-5 py-3.5 text-right">TVA</th>
                  <th class="px-5 py-3.5 text-right">Total HT</th>
                  <th class="px-5 py-3.5 text-right">Total TTC</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 bg-white">
                @for (item of q.items; track item.id) {
                  <tr>
                    <td class="px-5 py-3.5 text-slate-400 text-xs">{{ item.lineOrder }}</td>
                    <td class="px-5 py-3.5 font-medium text-slate-900">{{ item.description }}</td>
                    <td class="px-5 py-3.5 text-right text-slate-700">{{ item.quantity }} {{ item.unit }}</td>
                    <td class="px-5 py-3.5 text-right text-slate-700">{{ formatAmount(item.unitPrice, q.currency) }}</td>
                    <td class="px-5 py-3.5 text-right text-slate-600">
                      {{ item.discountRate > 0 ? item.discountRate + '%' : '—' }}
                    </td>
                    <td class="px-5 py-3.5 text-right text-slate-600">{{ item.vatRate }}%</td>
                    <td class="px-5 py-3.5 text-right text-slate-700">{{ formatAmount(item.lineSubtotal, q.currency) }}</td>
                    <td class="px-5 py-3.5 text-right font-semibold text-slate-900">{{ formatAmount(item.lineTotal, q.currency) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <div class="p-6 bg-slate-50/70 border-t border-slate-100 flex flex-col md:flex-row justify-between gap-6">
            <div class="space-y-3 text-xs text-slate-600 max-w-lg">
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

            <div class="w-full md:w-80 space-y-2 text-sm">
              <div class="flex justify-between text-slate-600">
                <span>Sous-total HT</span>
                <span class="font-medium text-slate-900">{{ formatAmount(q.subtotalAmount, q.currency) }}</span>
              </div>
              @if (q.discountAmount > 0) {
                <div class="flex justify-between text-emerald-700 text-xs">
                  <span>Total remises</span>
                  <span>-{{ formatAmount(q.discountAmount, q.currency) }}</span>
                </div>
              }
              <div class="flex justify-between text-slate-600">
                <span>Total TVA</span>
                <span class="font-medium text-slate-900">{{ formatAmount(q.vatAmount, q.currency) }}</span>
              </div>
              <div class="pt-2 border-t border-slate-200 flex justify-between items-baseline">
                <span class="font-semibold text-slate-900">Net à payer TTC</span>
                <span class="text-xl font-bold text-indigo-700">{{ formatAmount(q.totalAmount, q.currency) }}</span>
              </div>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class QuoteDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly quotesService = inject(QuotesService);
  private readonly notifications = inject(NotificationsService);

  protected readonly ArrowLeftIcon = ArrowLeft;
  protected readonly DownloadIcon = Download;
  protected readonly PencilIcon = Pencil;
  protected readonly SendIcon = Send;
  protected readonly CopyIcon = Copy;
  protected readonly ExternalLinkIcon = ExternalLink;
  protected readonly CheckCircle2Icon = CheckCircle2;
  protected readonly XCircleIcon = XCircle;
  protected readonly ArrowRightLeftIcon = ArrowRightLeft;
  protected readonly ReceiptIcon = Receipt;
  protected readonly AlertCircleIcon = AlertCircle;

  protected readonly quote = signal<QuoteDetail | null>(null);
  protected readonly loading = signal(false);
  protected readonly busy = signal(false);
  protected readonly copiedLink = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected acceptedByName = '';
  protected issueImmediatelyOnConvert = true;

  constructor() {
    effect(() => {
      const ev = this.notifications.latestEvent();
      const current = this.quote();
      if (ev && current && ev.entityId === current.id) {
        this.loadQuote(current.id);
      }
    });
  }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.loadQuote(id);
    }
  }

  protected loadQuote(id: string): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.quotesService.getById(id).subscribe({
      next: (res) => {
        this.quote.set(res);
        this.loading.set(false);
      },
      error: (err) => {
        this.errorMessage.set(extractApiErrorMessage(err));
        this.loading.set(false);
      },
    });
  }

  protected onDownloadPdf(): void {
    const q = this.quote();
    if (!q) return;
    this.busy.set(true);
    this.quotesService.downloadPdf(q.id).subscribe({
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

  protected onSend(): void {
    const q = this.quote();
    if (!q) return;
    this.busy.set(true);
    this.errorMessage.set(null);

    this.quotesService.send(q.id).subscribe({
      next: (updated) => {
        this.quote.set(updated);
        this.busy.set(false);
        this.notifications.notifyLocal(
          'Devis envoyé',
          `${updated.quoteNumber} a été envoyé par e-mail (PDF joint) avec son lien Portail Client.`,
        );
      },
      error: (err) => {
        this.busy.set(false);
        this.errorMessage.set(extractApiErrorMessage(err));
      },
    });
  }

  protected onAccept(): void {
    const q = this.quote();
    if (!q) return;
    this.busy.set(true);
    this.errorMessage.set(null);

    this.quotesService.accept(q.id, this.acceptedByName.trim() || undefined).subscribe({
      next: (updated) => {
        this.quote.set(updated);
        this.busy.set(false);
        this.notifications.notifyLocal(
          'Devis accepté',
          `Le devis ${updated.quoteNumber} est prêt à être converti en facture.`,
          'QuoteAccepted',
        );
      },
      error: (err) => {
        this.busy.set(false);
        this.errorMessage.set(extractApiErrorMessage(err));
      },
    });
  }

  protected onReject(): void {
    const q = this.quote();
    if (!q) return;
    this.busy.set(true);
    this.errorMessage.set(null);

    this.quotesService.reject(q.id).subscribe({
      next: (updated) => {
        this.quote.set(updated);
        this.busy.set(false);
        this.notifications.notifyLocal(
          'Devis refusé',
          `Le devis ${updated.quoteNumber} a été marqué comme refusé.`,
          'QuoteRejected',
        );
      },
      error: (err) => {
        this.busy.set(false);
        this.errorMessage.set(extractApiErrorMessage(err));
      },
    });
  }

  protected onConvertToInvoice(): void {
    const q = this.quote();
    if (!q) return;
    this.busy.set(true);
    this.errorMessage.set(null);

    this.quotesService.convertToInvoice(q.id, this.issueImmediatelyOnConvert).subscribe({
      next: (invoice) => {
        this.busy.set(false);
        this.notifications.notifyLocal(
          'Facture générée',
          `Le devis ${q.quoteNumber} a été converti en facture ${invoice.invoiceNumber}.`,
          'QuoteAccepted',
        );
        void this.router.navigate(['/app/invoices', invoice.id]);
      },
      error: (err) => {
        this.busy.set(false);
        this.errorMessage.set(extractApiErrorMessage(err));
      },
    });
  }

  protected portalUrl(token: string): string {
    return `${window.location.origin}/portal/quotes/${token}`;
  }

  protected copyPortalLink(token: string): void {
    const url = this.portalUrl(token);
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(url);
    }
    this.copiedLink.set(true);
    this.notifications.notifyLocal('Lien Portail Client copié', url);
    setTimeout(() => this.copiedLink.set(false), 3000);
  }

  protected formatAmount(amount: number, currency: string): string {
    return formatMoney(amount, currency);
  }
}
