import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  AlertCircle,
  ArrowLeft,
  Ban,
  BellRing,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Lock,
  LucideAngularModule,
  Mail,
  Pencil,
  Plus,
} from 'lucide-angular';
import { AuthService } from '../../core/auth/auth.service';
import {
  InvoiceDetail,
  PaymentMethod,
  extractApiErrorMessage,
} from '../../core/models/api.models';
import { InvoicesService } from '../../core/services/invoices.service';
import { NotificationsService } from '../../core/services/notifications.service';
import { todayIsoDate } from '../../core/utils/document-calculations.utils';
import { downloadBlob, formatMoney } from '../../core/utils/format.utils';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

@Component({
  selector: 'app-invoice-detail',
  imports: [RouterLink, FormsModule, DatePipe, LucideAngularModule, StatusBadgeComponent],
  template: `
    <div class="max-w-5xl mx-auto space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <a
          routerLink="/app/invoices"
          class="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-500"
        >
          <lucide-icon [img]="ArrowLeftIcon" class="w-3.5 h-3.5" />
          <span>Retour à la liste des factures</span>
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
          Chargement de la facture...
        </div>
      } @else if (invoice(); as inv) {
        <!-- Header & Actions -->
        <div class="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200/80 space-y-5">
          <div class="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
            <div>
              <div class="flex flex-wrap items-center gap-2.5">
                <h1 class="text-2xl font-bold font-mono tracking-tight text-slate-900">
                  {{ inv.invoiceNumber }}
                </h1>
                <app-status-badge kind="invoice" [value]="inv.status" />
                @if (inv.isLocked) {
                  <span
                    class="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 ring-1 ring-slate-200"
                    [title]="'Verrouillée le ' + (inv.lockedAt | date: 'dd/MM/yyyy HH:mm')"
                  >
                    <lucide-icon [img]="LockIcon" class="w-3 h-3 text-slate-500" />
                    <span>Verrouillée</span>
                  </span>
                }
              </div>

              <p class="mt-1.5 text-sm text-slate-600">
                Client : <strong class="text-slate-900">{{ inv.clientName }}</strong>
                ({{ inv.clientEmail }})
              </p>
              <p class="mt-0.5 text-xs text-slate-500">
                Émise le {{ inv.issueDate | date: 'dd/MM/yyyy' }} · Échéance
                <span [class]="inv.status === 'Overdue' ? 'text-rose-600 font-semibold' : ''">
                  {{ inv.dueDate | date: 'dd/MM/yyyy' }}
                </span>
              </p>
              @if (inv.sourceQuoteId) {
                <a
                  [routerLink]="['/app/quotes', inv.sourceQuoteId]"
                  class="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                >
                  <lucide-icon [img]="FileSpreadsheetIcon" class="w-3.5 h-3.5" />
                  <span>Issue d'un devis accepté — voir le devis source</span>
                </a>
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

              @if (inv.status === 'Draft' && !inv.isLocked) {
                <a
                  [routerLink]="['/app/invoices', inv.id, 'edit']"
                  class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <lucide-icon [img]="PencilIcon" class="w-4 h-4" />
                  <span>Modifier</span>
                </a>
                <button
                  type="button"
                  (click)="onIssue()"
                  [disabled]="busy()"
                  class="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                >
                  <lucide-icon [img]="CheckCircle2Icon" class="w-4 h-4" />
                  <span>Émettre &amp; Verrouiller</span>
                </button>
              }

              @if (inv.status !== 'Draft' && inv.status !== 'Cancelled') {
                <button
                  type="button"
                  (click)="onSendEmail()"
                  [disabled]="busy()"
                  class="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                >
                  <lucide-icon [img]="MailIcon" class="w-4 h-4" />
                  <span>Envoyer par e-mail (PDF)</span>
                </button>
              }

              @if (inv.publicToken) {
                <button
                  type="button"
                  (click)="copyPortalLink(inv.publicToken)"
                  class="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                >
                  <lucide-icon [img]="CopyIcon" class="w-4 h-4" />
                  <span>{{ copiedLink() ? 'Lien copié !' : 'Lien Portail' }}</span>
                </button>
                <a
                  [href]="portalUrl(inv.publicToken)"
                  target="_blank"
                  rel="noopener"
                  class="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  <lucide-icon [img]="ExternalLinkIcon" class="w-3.5 h-3.5" />
                  <span>Portail</span>
                </a>
              }

              @if (inv.remainingAmount > 0 && inv.status !== 'Draft' && inv.status !== 'Cancelled') {
                <button
                  type="button"
                  (click)="onGenerateReminder()"
                  [disabled]="busy()"
                  class="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50 cursor-pointer"
                >
                  <lucide-icon [img]="BellRingIcon" class="w-4 h-4" />
                  <span>Générer relance IA</span>
                </button>
              }

              @if (canCancel(inv)) {
                @if (confirmCancel()) {
                  <button
                    type="button"
                    (click)="onCancel()"
                    [disabled]="busy()"
                    class="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
                  >
                    Confirmer annulation
                  </button>
                  <button
                    type="button"
                    (click)="confirmCancel.set(false)"
                    class="rounded-xl px-2.5 py-2 text-xs text-slate-500 hover:bg-slate-100 cursor-pointer"
                  >
                    Non
                  </button>
                } @else {
                  <button
                    type="button"
                    (click)="confirmCancel.set(true)"
                    class="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <lucide-icon [img]="BanIcon" class="w-3.5 h-3.5" />
                    <span>Annuler</span>
                  </button>
                }
              }
            </div>
          </div>
        </div>

        <!-- Dedicated Payments Panel -->
        @if (inv.status !== 'Draft' && inv.status !== 'Cancelled') {
          <div class="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200/80 space-y-5">
            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div class="flex items-center gap-2">
                <div class="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <lucide-icon [img]="CreditCardIcon" class="w-4 h-4" />
                </div>
                <div>
                  <h2 class="text-base font-semibold text-slate-900">Suivi des paiements</h2>
                  <p class="text-xs text-slate-500">
                    {{ paidPercent() }}% encaissé · {{ inv.payments.length }} règlement{{ inv.payments.length > 1 ? 's' : '' }}
                  </p>
                </div>
              </div>

              @if (inv.remainingAmount > 0) {
                <button
                  type="button"
                  (click)="togglePaymentForm()"
                  class="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 cursor-pointer"
                >
                  <lucide-icon [img]="PlusIcon" class="w-4 h-4" />
                  <span>{{ showPaymentForm() ? 'Fermer' : 'Enregistrer un paiement' }}</span>
                </button>
              }
            </div>

            <!-- Progress bar & figures -->
            <div class="space-y-2">
              <div class="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  class="h-full rounded-full transition-all"
                  [class]="inv.remainingAmount <= 0 ? 'bg-emerald-500' : 'bg-indigo-500'"
                  [style.width.%]="paidPercent()"
                ></div>
              </div>
              <div class="grid grid-cols-3 gap-4 text-xs pt-1">
                <div>
                  <p class="text-slate-500">Total TTC</p>
                  <p class="font-semibold text-slate-900 text-sm">{{ formatAmount(inv.totalAmount, inv.currency) }}</p>
                </div>
                <div>
                  <p class="text-slate-500">Déjà encaissé</p>
                  <p class="font-semibold text-emerald-700 text-sm">{{ formatAmount(inv.amountPaid, inv.currency) }}</p>
                </div>
                <div class="text-right">
                  <p class="text-slate-500">Reste à encaisser</p>
                  <p
                    class="font-bold text-sm"
                    [class]="inv.remainingAmount > 0 ? 'text-amber-700' : 'text-emerald-700'"
                  >
                    {{ formatAmount(inv.remainingAmount, inv.currency) }}
                  </p>
                </div>
              </div>
            </div>

            <!-- Record Payment Form -->
            @if (showPaymentForm() && inv.remainingAmount > 0) {
              <form
                (ngSubmit)="onRecordPayment()"
                class="rounded-xl bg-emerald-50/60 p-4 ring-1 ring-emerald-200 space-y-4"
              >
                <p class="text-xs font-semibold uppercase tracking-wider text-emerald-800">
                  Nouveau règlement (partiel ou total)
                </p>

                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label class="block text-xs font-medium text-slate-700">
                      Montant ({{ inv.currency }}) *
                    </label>
                    <input
                      type="number"
                      step="0.001"
                      min="0.001"
                      [max]="inv.remainingAmount"
                      name="payAmount"
                      [(ngModel)]="paymentAmount"
                      required
                      class="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label class="block text-xs font-medium text-slate-700">Date *</label>
                    <input
                      type="date"
                      name="payDate"
                      [(ngModel)]="paymentDate"
                      required
                      class="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label class="block text-xs font-medium text-slate-700">Mode de règlement *</label>
                    <select
                      name="payMethod"
                      [(ngModel)]="paymentMethod"
                      class="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                    >
                      <option value="BankTransfer">Virement bancaire</option>
                      <option value="Check">Chèque</option>
                      <option value="Cash">Espèces</option>
                      <option value="Card">Carte bancaire</option>
                      <option value="Other">Autre</option>
                    </select>
                  </div>

                  <div>
                    <label class="block text-xs font-medium text-slate-700">Référence</label>
                    <input
                      type="text"
                      name="payRef"
                      [(ngModel)]="paymentReference"
                      placeholder="Ex. VIR-2026-0842"
                      class="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                    />
                  </div>

                  <div class="sm:col-span-2 lg:col-span-4">
                    <label class="block text-xs font-medium text-slate-700">Commentaire (optionnel)</label>
                    <input
                      type="text"
                      name="payNotes"
                      [(ngModel)]="paymentNotes"
                      placeholder="Ex. Acompte 50% reçu sur compte BIAT"
                      class="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div class="flex justify-end gap-2">
                  <button
                    type="button"
                    (click)="showPaymentForm.set(false)"
                    class="rounded-lg px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-white cursor-pointer"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    [disabled]="busy() || paymentAmount <= 0 || paymentAmount > inv.remainingAmount"
                    class="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                  >
                    {{ busy() ? 'Validation...' : 'Valider le règlement' }}
                  </button>
                </div>
              </form>
            }

            <!-- Payments history -->
            @if (inv.payments.length > 0) {
              <div class="overflow-x-auto rounded-xl ring-1 ring-slate-200/80">
                <table class="min-w-full divide-y divide-slate-200 text-xs">
                  <thead class="bg-slate-50 text-left font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th class="px-4 py-2.5">Date</th>
                      <th class="px-4 py-2.5">Méthode</th>
                      <th class="px-4 py-2.5">Référence</th>
                      <th class="px-4 py-2.5">Notes</th>
                      <th class="px-4 py-2.5 text-right">Montant</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-100 bg-white">
                    @for (pay of inv.payments; track pay.id) {
                      <tr>
                        <td class="px-4 py-2.5 text-slate-700">{{ pay.paymentDate | date: 'dd/MM/yyyy' }}</td>
                        <td class="px-4 py-2.5 font-medium text-slate-900">{{ paymentMethodLabel(pay.method) }}</td>
                        <td class="px-4 py-2.5 font-mono text-slate-600">{{ pay.reference || '—' }}</td>
                        <td class="px-4 py-2.5 text-slate-600">{{ pay.notes || '—' }}</td>
                        <td class="px-4 py-2.5 text-right font-semibold text-emerald-700">
                          +{{ formatAmount(pay.amount, inv.currency) }}
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }
          </div>
        }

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
                @for (item of inv.items; track item.id) {
                  <tr>
                    <td class="px-5 py-3.5 text-slate-400 text-xs">{{ item.lineOrder }}</td>
                    <td class="px-5 py-3.5 font-medium text-slate-900">{{ item.description }}</td>
                    <td class="px-5 py-3.5 text-right text-slate-700">{{ item.quantity }} {{ item.unit }}</td>
                    <td class="px-5 py-3.5 text-right text-slate-700">{{ formatAmount(item.unitPrice, inv.currency) }}</td>
                    <td class="px-5 py-3.5 text-right text-slate-600">
                      {{ item.discountRate > 0 ? item.discountRate + '%' : '—' }}
                    </td>
                    <td class="px-5 py-3.5 text-right text-slate-600">{{ item.vatRate }}%</td>
                    <td class="px-5 py-3.5 text-right text-slate-700">{{ formatAmount(item.lineSubtotal, inv.currency) }}</td>
                    <td class="px-5 py-3.5 text-right font-semibold text-slate-900">{{ formatAmount(item.lineTotal, inv.currency) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <div class="p-6 bg-slate-50/70 border-t border-slate-100 flex flex-col md:flex-row justify-between gap-6">
            <div class="text-xs text-slate-600 max-w-lg">
              @if (inv.notes) {
                <p class="font-semibold text-slate-800">Notes</p>
                <p class="mt-0.5 whitespace-pre-line">{{ inv.notes }}</p>
              }
            </div>

            <div class="w-full md:w-80 space-y-2 text-sm">
              <div class="flex justify-between text-slate-600">
                <span>Sous-total HT</span>
                <span class="font-medium text-slate-900">{{ formatAmount(inv.subtotalAmount, inv.currency) }}</span>
              </div>
              @if (inv.discountAmount > 0) {
                <div class="flex justify-between text-emerald-700 text-xs">
                  <span>Total remises</span>
                  <span>-{{ formatAmount(inv.discountAmount, inv.currency) }}</span>
                </div>
              }
              <div class="flex justify-between text-slate-600">
                <span>Total TVA</span>
                <span class="font-medium text-slate-900">{{ formatAmount(inv.vatAmount, inv.currency) }}</span>
              </div>
              @if (inv.stampDutyAmount > 0) {
                <div class="flex justify-between text-slate-600">
                  <span>Timbre fiscal</span>
                  <span class="font-medium text-slate-900">{{ formatAmount(inv.stampDutyAmount, inv.currency) }}</span>
                </div>
              }
              <div class="pt-2 border-t border-slate-200 flex justify-between items-baseline">
                <span class="font-semibold text-slate-900">Net à payer TTC</span>
                <span class="text-xl font-bold text-indigo-700">{{ formatAmount(inv.totalAmount, inv.currency) }}</span>
              </div>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class InvoiceDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly authService = inject(AuthService);
  private readonly invoicesService = inject(InvoicesService);
  private readonly notifications = inject(NotificationsService);

  protected readonly ArrowLeftIcon = ArrowLeft;
  protected readonly DownloadIcon = Download;
  protected readonly PencilIcon = Pencil;
  protected readonly CheckCircle2Icon = CheckCircle2;
  protected readonly MailIcon = Mail;
  protected readonly CopyIcon = Copy;
  protected readonly ExternalLinkIcon = ExternalLink;
  protected readonly BellRingIcon = BellRing;
  protected readonly BanIcon = Ban;
  protected readonly LockIcon = Lock;
  protected readonly CreditCardIcon = CreditCard;
  protected readonly PlusIcon = Plus;
  protected readonly FileSpreadsheetIcon = FileSpreadsheet;
  protected readonly AlertCircleIcon = AlertCircle;

  protected readonly invoice = signal<InvoiceDetail | null>(null);
  protected readonly loading = signal(false);
  protected readonly busy = signal(false);
  protected readonly copiedLink = signal(false);
  protected readonly showPaymentForm = signal(false);
  protected readonly confirmCancel = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected paymentAmount = 0;
  protected paymentDate = todayIsoDate();
  protected paymentMethod: PaymentMethod = 'BankTransfer';
  protected paymentReference = '';
  protected paymentNotes = '';

  protected readonly paidPercent = computed(() => {
    const inv = this.invoice();
    if (!inv || inv.totalAmount <= 0) return 0;
    return Math.min(100, Math.round((inv.amountPaid / inv.totalAmount) * 100));
  });

  constructor() {
    effect(() => {
      const ev = this.notifications.latestEvent();
      const current = this.invoice();
      if (ev && current && ev.entityId === current.id) {
        this.loadInvoice(current.id);
      }
    });
  }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.loadInvoice(id);
    }
  }

  protected loadInvoice(id: string): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.invoicesService.getById(id).subscribe({
      next: (res) => {
        this.invoice.set(res);
        this.paymentAmount = res.remainingAmount;
        this.loading.set(false);
      },
      error: (err) => {
        this.errorMessage.set(extractApiErrorMessage(err));
        this.loading.set(false);
      },
    });
  }

  protected canCancel(inv: InvoiceDetail): boolean {
    return (
      this.authService.isAdmin() &&
      inv.amountPaid === 0 &&
      inv.status !== 'Cancelled' &&
      inv.status !== 'Paid'
    );
  }

  protected togglePaymentForm(): void {
    const inv = this.invoice();
    if (!this.showPaymentForm() && inv) {
      this.paymentAmount = inv.remainingAmount;
      this.paymentDate = todayIsoDate();
      this.paymentMethod = 'BankTransfer';
      this.paymentReference = '';
      this.paymentNotes = '';
    }
    this.showPaymentForm.set(!this.showPaymentForm());
  }

  protected onDownloadPdf(): void {
    const inv = this.invoice();
    if (!inv) return;
    this.busy.set(true);
    this.invoicesService.downloadPdf(inv.id).subscribe({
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

  protected onIssue(): void {
    const inv = this.invoice();
    if (!inv) return;
    this.busy.set(true);
    this.errorMessage.set(null);

    this.invoicesService.issue(inv.id).subscribe({
      next: (updated) => {
        this.invoice.set(updated);
        this.paymentAmount = updated.remainingAmount;
        this.busy.set(false);
        this.notifications.notifyLocal(
          'Facture émise & verrouillée',
          `Numéro définitif attribué : ${updated.invoiceNumber}.`,
        );
      },
      error: (err) => {
        this.busy.set(false);
        this.errorMessage.set(extractApiErrorMessage(err));
      },
    });
  }

  protected onSendEmail(): void {
    const inv = this.invoice();
    if (!inv) return;
    this.busy.set(true);
    this.errorMessage.set(null);

    this.invoicesService.sendEmail(inv.id).subscribe({
      next: () => {
        this.busy.set(false);
        this.notifications.notifyLocal(
          'Facture envoyée par e-mail',
          `${inv.invoiceNumber}.pdf a été transmis à ${inv.clientEmail} (visible dans Mailpit).`,
        );
      },
      error: (err) => {
        this.busy.set(false);
        this.errorMessage.set(extractApiErrorMessage(err));
      },
    });
  }

  protected onRecordPayment(): void {
    const inv = this.invoice();
    if (!inv || this.busy()) return;
    this.busy.set(true);
    this.errorMessage.set(null);

    this.invoicesService
      .recordPayment(inv.id, {
        amount: Number(this.paymentAmount),
        paymentDate: this.paymentDate,
        method: this.paymentMethod,
        reference: this.paymentReference.trim() || null,
        notes: this.paymentNotes.trim() || null,
      })
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.showPaymentForm.set(false);
          this.notifications.notifyLocal(
            'Paiement enregistré',
            `Règlement de ${this.formatAmount(this.paymentAmount, inv.currency)} ajouté sur ${inv.invoiceNumber}.`,
            'PaymentRecorded',
          );
          this.loadInvoice(inv.id);
        },
        error: (err) => {
          this.busy.set(false);
          this.errorMessage.set(extractApiErrorMessage(err));
        },
      });
  }

  protected onGenerateReminder(): void {
    const inv = this.invoice();
    if (!inv) return;
    this.busy.set(true);
    this.errorMessage.set(null);

    this.invoicesService.generateReminder(inv.id).subscribe({
      next: (reminder) => {
        this.busy.set(false);
        this.notifications.notifyLocal(
          'Brouillon de relance généré',
          `Relance « ${reminder.subject} » prête à valider dans l'onglet Relances IA.`,
        );
        void this.router.navigate(['/app/reminders']);
      },
      error: (err) => {
        this.busy.set(false);
        this.errorMessage.set(extractApiErrorMessage(err));
      },
    });
  }

  protected onCancel(): void {
    const inv = this.invoice();
    if (!inv) return;
    this.busy.set(true);
    this.errorMessage.set(null);

    this.invoicesService.cancel(inv.id).subscribe({
      next: (updated) => {
        this.invoice.set(updated);
        this.confirmCancel.set(false);
        this.busy.set(false);
        this.notifications.notifyLocal(
          'Facture annulée',
          `La facture ${updated.invoiceNumber} a été annulée.`,
        );
      },
      error: (err) => {
        this.busy.set(false);
        this.confirmCancel.set(false);
        this.errorMessage.set(extractApiErrorMessage(err));
      },
    });
  }

  protected portalUrl(token: string): string {
    return `${window.location.origin}/portal/invoices/${token}`;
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

  protected paymentMethodLabel(method: PaymentMethod): string {
    switch (method) {
      case 'BankTransfer':
        return 'Virement bancaire';
      case 'Check':
        return 'Chèque';
      case 'Cash':
        return 'Espèces';
      case 'Card':
        return 'Carte bancaire';
      default:
        return 'Autre';
    }
  }

  protected formatAmount(amount: number, currency: string): string {
    return formatMoney(amount, currency);
  }
}
