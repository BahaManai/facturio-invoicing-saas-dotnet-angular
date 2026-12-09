import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  AlertCircle,
  ArrowLeft,
  Ban,
  BellRing,
  Check,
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
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';
import { NotificationsService } from '../../core/services/notifications.service';
import { todayIsoDate } from '../../core/utils/document-calculations.utils';
import { downloadBlob, formatMoney } from '../../core/utils/format.utils';
import { LifecycleStepperComponent } from '../../shared/components/lifecycle-stepper.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

@Component({
  selector: 'app-invoice-detail',
  imports: [
    RouterLink,
    FormsModule,
    DatePipe,
    LucideAngularModule,
    StatusBadgeComponent,
    LifecycleStepperComponent,
  ],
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
        <div class="flex items-start gap-2.5 rounded-xl bg-rose-50 p-4 text-sm text-rose-700 ring-1 ring-rose-200">
          <lucide-icon [img]="AlertCircleIcon" class="w-4 h-4 mt-0.5 shrink-0" />
          <span>{{ errorMessage() }}</span>
        </div>
      }

      @if (loading()) {
        <div class="card-fintech rounded-2xl p-6 space-y-4">
          <div class="h-6 w-48 rounded skeleton-shimmer"></div>
          <div class="h-10 w-full rounded-xl skeleton-shimmer"></div>
          <div class="h-44 w-full rounded-xl skeleton-shimmer"></div>
        </div>
      } @else if (invoice(); as inv) {
        <!-- Lifecycle Stepper & Document Header -->
        <div class="card-fintech rounded-2xl p-6 space-y-5">
          <div class="pb-4 border-b border-slate-100">
            <app-lifecycle-stepper kind="invoice" [status]="inv.status" />
          </div>

          <div class="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
            <div>
              <div class="flex flex-wrap items-center gap-2.5">
                <h1 class="text-2xl font-bold font-mono tracking-tight text-slate-900">
                  {{ inv.invoiceNumber }}
                </h1>
                <app-status-badge kind="invoice" [value]="inv.status" />
                @if (inv.isLocked) {
                  <span
                    class="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-200/80"
                    [title]="'Verrouillée le ' + (inv.lockedAt | date: 'dd/MM/yyyy HH:mm')"
                  >
                    <lucide-icon [img]="LockIcon" class="w-3 h-3 text-slate-500" />
                    <span>Verrouillée</span>
                  </span>
                }
              </div>

              <p class="mt-1.5 text-sm text-slate-600">
                Client : <strong class="text-slate-900">{{ inv.clientName }}</strong>
                <span class="text-slate-400"> · </span>
                <span>{{ inv.clientEmail }}</span>
              </p>
              <p class="mt-0.5 text-xs text-slate-500 money">
                Émise le {{ inv.issueDate | date: 'dd/MM/yyyy' }} · Échéance
                <span [class]="inv.status === 'Overdue' ? 'text-rose-600 font-semibold' : ''">
                  {{ inv.dueDate | date: 'dd/MM/yyyy' }}
                </span>
              </p>
              @if (inv.sourceQuoteId) {
                <a
                  [routerLink]="['/app/quotes', inv.sourceQuoteId]"
                  class="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors"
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
                class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 active:scale-[0.98] disabled:opacity-50 transition-all cursor-pointer"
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
                  class="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 active:scale-[0.98] disabled:opacity-50 transition-all cursor-pointer"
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
                  class="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 active:scale-[0.98] disabled:opacity-50 transition-all cursor-pointer"
                >
                  <lucide-icon [img]="MailIcon" class="w-4 h-4" />
                  <span>Envoyer par e-mail (PDF)</span>
                </button>
              }

              @if (inv.publicToken) {
                <button
                  type="button"
                  (click)="copyPortalLink(inv.publicToken)"
                  class="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer"
                  [class]="
                    copiedLink()
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                      : 'border-indigo-200 bg-indigo-50/80 text-indigo-700 hover:bg-indigo-100'
                  "
                >
                  <lucide-icon [img]="copiedLink() ? CheckIcon : CopyIcon" class="w-4 h-4" />
                  <span>{{ copiedLink() ? 'Lien copié !' : 'Lien Portail' }}</span>
                </button>
                <a
                  [href]="portalUrl(inv.publicToken)"
                  target="_blank"
                  rel="noopener"
                  class="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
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
                  class="inline-flex items-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50 px-3.5 py-2 text-xs font-semibold text-violet-800 hover:bg-violet-100 disabled:opacity-50 cursor-pointer"
                >
                  <lucide-icon [img]="BellRingIcon" class="w-4 h-4" />
                  <span>Relance IA</span>
                </button>
              }

              @if (canCancel(inv)) {
                <button
                  type="button"
                  (click)="onCancel()"
                  [disabled]="busy()"
                  class="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                >
                  <lucide-icon [img]="BanIcon" class="w-3.5 h-3.5" />
                  <span>Annuler</span>
                </button>
              }
            </div>
          </div>
        </div>

        <!-- Dedicated Payments Panel -->
        @if (inv.status !== 'Draft' && inv.status !== 'Cancelled') {
          <div class="card-fintech rounded-2xl p-6 space-y-5">
            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div class="flex items-center gap-3">
                <div class="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100 flex items-center justify-center">
                  <lucide-icon [img]="CreditCardIcon" class="w-5 h-5" />
                </div>
                <div>
                  <h2 class="text-base font-bold text-slate-900">Suivi des paiements</h2>
                  <p class="text-xs text-slate-500 money">
                    {{ paidPercent() }}% encaissé · {{ inv.payments.length }} règlement{{ inv.payments.length > 1 ? 's' : '' }}
                  </p>
                </div>
              </div>

              @if (inv.remainingAmount > 0) {
                <button
                  type="button"
                  (click)="togglePaymentForm()"
                  class="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 active:scale-[0.98] transition-all cursor-pointer"
                >
                  <lucide-icon [img]="PlusIcon" class="w-4 h-4" />
                  <span>{{ showPaymentForm() ? 'Fermer' : 'Enregistrer un paiement' }}</span>
                </button>
              }
            </div>

            <!-- 3 Financial Tiles + Animated Progress Bar -->
            <div class="space-y-3">
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div class="rounded-xl bg-slate-50/90 p-3.5 ring-1 ring-slate-200/70">
                  <p class="text-[11px] font-medium text-slate-500">Total TTC</p>
                  <p class="mt-0.5 font-display text-base font-bold text-slate-900 money">
                    {{ formatAmount(inv.totalAmount, inv.currency) }}
                  </p>
                </div>
                <div class="rounded-xl bg-emerald-50/70 p-3.5 ring-1 ring-emerald-200/70">
                  <p class="text-[11px] font-medium text-emerald-700">Déjà encaissé</p>
                  <p class="mt-0.5 font-display text-base font-bold text-emerald-700 money">
                    {{ formatAmount(inv.amountPaid, inv.currency) }}
                  </p>
                </div>
                <div
                  class="rounded-xl p-3.5 ring-1"
                  [class]="
                    inv.remainingAmount > 0
                      ? 'bg-amber-50/70 ring-amber-200/70'
                      : 'bg-emerald-50/70 ring-emerald-200/70'
                  "
                >
                  <p
                    class="text-[11px] font-medium"
                    [class]="inv.remainingAmount > 0 ? 'text-amber-800' : 'text-emerald-700'"
                  >
                    Reste à encaisser
                  </p>
                  <p
                    class="mt-0.5 font-display text-base font-bold money"
                    [class]="inv.remainingAmount > 0 ? 'text-amber-800' : 'text-emerald-700'"
                  >
                    {{ formatAmount(inv.remainingAmount, inv.currency) }}
                  </p>
                </div>
              </div>

              <div class="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  class="h-full rounded-full transition-all duration-700"
                  [class]="inv.remainingAmount <= 0 ? 'bg-emerald-500' : 'bg-gradient-to-r from-indigo-500 to-emerald-500'"
                  [style.width.%]="paidPercent()"
                ></div>
              </div>
            </div>

            <!-- Record Payment Form -->
            @if (showPaymentForm() && inv.remainingAmount > 0) {
              <form
                (ngSubmit)="onRecordPayment()"
                class="rounded-xl bg-emerald-50/60 p-4 ring-1 ring-emerald-200/90 space-y-4 animate-fade-up"
              >
                <p class="text-xs font-bold uppercase tracking-wider text-emerald-800">
                  Nouveau règlement (partiel ou total)
                </p>

                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label class="block text-xs font-semibold text-slate-700">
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
                      [class.border-rose-400]="paymentAmountError(inv)"
                      class="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm money focus:border-emerald-500 focus:outline-none"
                    />
                    @if (paymentAmountError(inv); as err) {
                      <p class="mt-1 text-[11px] font-medium text-rose-600">{{ err }}</p>
                    }
                  </div>

                  <div>
                    <label class="block text-xs font-semibold text-slate-700">Date *</label>
                    <input
                      type="date"
                      name="payDate"
                      [(ngModel)]="paymentDate"
                      required
                      class="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm money focus:border-emerald-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label class="block text-xs font-semibold text-slate-700">Mode de règlement *</label>
                    <select
                      name="payMethod"
                      [(ngModel)]="paymentMethod"
                      class="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                    >
                      <option value="BankTransfer">Virement bancaire</option>
                      <option value="Check">Chèque</option>
                      <option value="Cash">Espèces</option>
                      <option value="Card">Carte bancaire</option>
                      <option value="Other">Autre</option>
                    </select>
                  </div>

                  <div>
                    <label class="block text-xs font-semibold text-slate-700">Référence</label>
                    <input
                      type="text"
                      name="payRef"
                      [(ngModel)]="paymentReference"
                      placeholder="Ex. VIR-2026-0842"
                      class="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-mono focus:border-emerald-500 focus:outline-none"
                    />
                  </div>

                  <div class="sm:col-span-2 lg:col-span-4">
                    <label class="block text-xs font-semibold text-slate-700">Commentaire (optionnel)</label>
                    <input
                      type="text"
                      name="payNotes"
                      [(ngModel)]="paymentNotes"
                      placeholder="Ex. Acompte 50% reçu sur compte BIAT"
                      class="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div class="flex justify-end gap-2">
                  <button
                    type="button"
                    (click)="showPaymentForm.set(false)"
                    class="rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-white cursor-pointer"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    [disabled]="busy() || paymentAmount <= 0 || paymentAmount > inv.remainingAmount"
                    class="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                  >
                    {{ busy() ? 'Validation...' : 'Valider le règlement' }}
                  </button>
                </div>
              </form>
            }

            <!-- Payments history -->
            @if (inv.payments.length > 0) {
              <div class="overflow-x-auto rounded-xl ring-1 ring-slate-200/80">
                <table class="min-w-full divide-y divide-slate-200/80 text-xs">
                  <thead class="bg-slate-50/80 text-left font-semibold uppercase tracking-wider text-slate-500">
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
                        <td class="px-4 py-2.5 text-slate-700 money">{{ pay.paymentDate | date: 'dd/MM/yyyy' }}</td>
                        <td class="px-4 py-2.5 font-semibold text-slate-900">{{ paymentMethodLabel(pay.method) }}</td>
                        <td class="px-4 py-2.5 font-mono text-slate-600">{{ pay.reference || '—' }}</td>
                        <td class="px-4 py-2.5 text-slate-600">{{ pay.notes || '—' }}</td>
                        <td class="px-4 py-2.5 text-right font-bold text-emerald-700 money">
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
        <div class="card-fintech rounded-2xl overflow-hidden">
          <div class="overflow-x-auto">
            <table class="min-w-full divide-y divide-slate-200/80 text-sm">
              <thead class="bg-slate-50/80 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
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
                    <td class="px-5 py-3.5 text-slate-400 text-xs font-mono">{{ item.lineOrder }}</td>
                    <td class="px-5 py-3.5 font-medium text-slate-900">{{ item.description }}</td>
                    <td class="px-5 py-3.5 text-right text-slate-700 money">{{ item.quantity }} {{ item.unit }}</td>
                    <td class="px-5 py-3.5 text-right text-slate-700 money">{{ formatAmount(item.unitPrice, inv.currency) }}</td>
                    <td class="px-5 py-3.5 text-right text-slate-600 money">
                      {{ item.discountRate > 0 ? item.discountRate + '%' : '—' }}
                    </td>
                    <td class="px-5 py-3.5 text-right text-slate-600 money">{{ item.vatRate }}%</td>
                    <td class="px-5 py-3.5 text-right text-slate-700 money">{{ formatAmount(item.lineSubtotal, inv.currency) }}</td>
                    <td class="px-5 py-3.5 text-right font-semibold text-slate-900 money">{{ formatAmount(item.lineTotal, inv.currency) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <div class="p-6 bg-slate-50/70 border-t border-slate-100 flex flex-col md:flex-row justify-between gap-6">
            <div class="text-xs text-slate-600 max-w-lg">
              @if (inv.notes) {
                <p class="font-bold text-slate-800">Notes</p>
                <p class="mt-0.5 whitespace-pre-line">{{ inv.notes }}</p>
              }
            </div>

            <div class="w-full md:w-80 space-y-2 text-sm">
              <div class="flex justify-between text-slate-600">
                <span>Sous-total HT</span>
                <span class="font-medium text-slate-900 money">{{ formatAmount(inv.subtotalAmount, inv.currency) }}</span>
              </div>
              @if (inv.discountAmount > 0) {
                <div class="flex justify-between text-emerald-700 text-xs">
                  <span>Total remises</span>
                  <span class="money">-{{ formatAmount(inv.discountAmount, inv.currency) }}</span>
                </div>
              }
              <div class="flex justify-between text-slate-600">
                <span>Total TVA</span>
                <span class="font-medium text-slate-900 money">{{ formatAmount(inv.vatAmount, inv.currency) }}</span>
              </div>
              @if (inv.stampDutyAmount > 0) {
                <div class="flex justify-between text-slate-600">
                  <span>Timbre fiscal</span>
                  <span class="font-medium text-slate-900 money">{{ formatAmount(inv.stampDutyAmount, inv.currency) }}</span>
                </div>
              }
              <div class="pt-2.5 border-t border-slate-200 flex justify-between items-baseline">
                <span class="font-semibold text-slate-900">Net à payer TTC</span>
                <span class="font-display text-xl font-bold text-indigo-700 money">
                  {{ formatAmount(inv.totalAmount, inv.currency) }}
                </span>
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
  private readonly confirmDialog = inject(ConfirmDialogService);

  protected readonly ArrowLeftIcon = ArrowLeft;
  protected readonly DownloadIcon = Download;
  protected readonly PencilIcon = Pencil;
  protected readonly CheckCircle2Icon = CheckCircle2;
  protected readonly MailIcon = Mail;
  protected readonly CopyIcon = Copy;
  protected readonly CheckIcon = Check;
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

  protected paymentAmountError(inv: InvoiceDetail): string | null {
    const val = Number(this.paymentAmount);
    if (!(val > 0)) return 'Le montant doit être supérieur à 0.';
    if (val > inv.remainingAmount) {
      return `Ne peut pas dépasser le reste dû (${this.formatAmount(inv.remainingAmount, inv.currency)}).`;
    }
    return null;
  }

  protected async onCancel(): Promise<void> {
    const inv = this.invoice();
    if (!inv) return;

    const confirmed = await this.confirmDialog.confirm({
      title: `Annuler la facture ${inv.invoiceNumber} ?`,
      message:
        'Cette action est irréversible : la facture passera définitivement au statut Annulée et ne pourra plus recevoir de paiement.',
      confirmLabel: 'Annuler la facture',
      variant: 'danger',
    });

    if (!confirmed) return;

    this.busy.set(true);
    this.errorMessage.set(null);

    this.invoicesService.cancel(inv.id).subscribe({
      next: (updated) => {
        this.invoice.set(updated);
        this.busy.set(false);
        this.notifications.notifyLocal(
          'Facture annulée',
          `La facture ${updated.invoiceNumber} a été annulée.`,
        );
      },
      error: (err) => {
        this.busy.set(false);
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
