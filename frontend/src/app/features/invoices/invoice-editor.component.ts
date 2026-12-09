import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  LucideAngularModule,
  Plus,
  Save,
  Trash2,
} from 'lucide-angular';
import { forkJoin } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import {
  CatalogItem,
  Client,
  DocumentLineInput,
  extractApiErrorMessage,
} from '../../core/models/api.models';
import { CatalogService } from '../../core/services/catalog.service';
import { ClientsService } from '../../core/services/clients.service';
import { InvoicesService } from '../../core/services/invoices.service';
import { NotificationsService } from '../../core/services/notifications.service';
import { SettingsService } from '../../core/services/settings.service';
import {
  EditableDocumentLine,
  addDaysIsoDate,
  computeDocumentTotals,
  computeLineAmounts,
  todayIsoDate,
} from '../../core/utils/document-calculations.utils';
import { formatMoney } from '../../core/utils/format.utils';

@Component({
  selector: 'app-invoice-editor',
  imports: [FormsModule, RouterLink, LucideAngularModule],
  template: `
    <div class="max-w-7xl mx-auto space-y-6">
      <div>
        <a
          [routerLink]="invoiceId() ? ['/app/invoices', invoiceId()] : ['/app/invoices']"
          class="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-500"
        >
          <lucide-icon [img]="ArrowLeftIcon" class="w-3.5 h-3.5" />
          <span>Retour aux factures</span>
        </a>
        <h1 class="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900">
          {{ invoiceId() ? 'Modifier la facture ' + invoiceNumber() : 'Nouvelle facture' }}
        </h1>
      </div>

      @if (errorMessage()) {
        <div class="flex items-start gap-2.5 rounded-xl bg-rose-50 p-4 text-sm text-rose-700 ring-1 ring-rose-200">
          <lucide-icon [img]="AlertCircleIcon" class="w-4 h-4 mt-0.5 shrink-0" />
          <span>{{ errorMessage() }}</span>
        </div>
      }

      @if (loading()) {
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div class="lg:col-span-8 card-fintech rounded-2xl p-6 h-80 skeleton-shimmer"></div>
          <div class="lg:col-span-4 card-fintech rounded-2xl p-6 h-64 skeleton-shimmer"></div>
        </div>
      } @else {
        <form (ngSubmit)="onSave(false)" class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <!-- Left 8 columns -->
          <div class="lg:col-span-8 space-y-5">
            <!-- Metadata card -->
            <div class="card-fintech rounded-2xl p-6 space-y-4">
              <h2 class="text-xs font-bold uppercase tracking-wider text-slate-500">
                1. Facturation &amp; Échéance
              </h2>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div class="sm:col-span-2">
                  <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                    Client *
                  </label>
                  <select
                    name="clientId"
                    [ngModel]="clientId()"
                    (ngModelChange)="onClientChange($event)"
                    required
                    class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
                  >
                    <option value="" disabled>— Sélectionner un client —</option>
                    @for (client of clients(); track client.id) {
                      <option [value]="client.id">{{ client.companyName }} ({{ client.email }})</option>
                    }
                  </select>
                </div>

                <div>
                  <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                    Date d'émission *
                  </label>
                  <input
                    type="date"
                    name="issueDate"
                    [ngModel]="issueDate()"
                    (ngModelChange)="issueDate.set($event)"
                    required
                    class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm money focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
                  />
                </div>

                <div>
                  <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                    Date d'échéance *
                  </label>
                  <input
                    type="date"
                    name="dueDate"
                    [ngModel]="dueDate()"
                    (ngModelChange)="dueDate.set($event)"
                    required
                    [class.border-rose-400]="dateOrderError()"
                    class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm money focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
                  />
                  @if (dateOrderError(); as err) {
                    <p class="mt-1 text-xs font-medium text-rose-600">{{ err }}</p>
                  }
                </div>

                <div>
                  <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                    Devise *
                  </label>
                  <select
                    name="currency"
                    [ngModel]="currency()"
                    (ngModelChange)="currency.set($event)"
                    class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
                  >
                    <option value="TND">TND — Dinar Tunisien</option>
                    <option value="EUR">EUR — Euro</option>
                    <option value="USD">USD — Dollar US</option>
                  </select>
                </div>

                <div>
                  <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                    Timbre fiscal ({{ currency() }})
                  </label>
                  <input
                    type="number"
                    step="0.001"
                    min="0"
                    name="stampDutyAmount"
                    [ngModel]="stampDutyAmount()"
                    (ngModelChange)="stampDutyAmount.set(+$event)"
                    [class.border-rose-400]="stampDutyAmount() < 0"
                    class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm money focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
                  />
                  @if (stampDutyAmount() < 0) {
                    <p class="mt-1 text-xs font-medium text-rose-600">Le timbre fiscal ne peut pas être négatif.</p>
                  }
                </div>
              </div>
            </div>

            <!-- Multi-line editor -->
            <div class="card-fintech rounded-2xl p-6 space-y-4">
              <div class="flex items-center justify-between gap-2">
                <div>
                  <h2 class="text-xs font-bold uppercase tracking-wider text-slate-500">
                    2. Lignes de facturation ({{ lines().length }})
                  </h2>
                  <p class="mt-0.5 text-xs text-slate-500">
                    Ajoutez des prestations depuis le catalogue ou saisissez des lignes libres.
                  </p>
                </div>
                <button
                  type="button"
                  (click)="addLine()"
                  class="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/80 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 active:scale-[0.98] transition-all cursor-pointer"
                >
                  <lucide-icon [img]="PlusIcon" class="w-4 h-4" />
                  <span>Ajouter une ligne</span>
                </button>
              </div>

              <div class="space-y-3">
                @for (line of lines(); track $index; let idx = $index) {
                  <div class="rounded-xl border border-slate-200/90 bg-slate-50/50 p-4 space-y-3 animate-fade-up">
                    <div class="flex items-center justify-between gap-2">
                      <span class="inline-flex items-center rounded-md bg-white px-2 py-0.5 text-[11px] font-mono font-semibold text-slate-500 ring-1 ring-slate-200">
                        Ligne #{{ idx + 1 }}
                      </span>
                      <button
                        type="button"
                        (click)="removeLine(idx)"
                        [disabled]="lines().length <= 1"
                        class="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-30 cursor-pointer"
                      >
                        <lucide-icon [img]="Trash2Icon" class="w-3.5 h-3.5" />
                        <span>Retirer</span>
                      </button>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-12 gap-3">
                      <div class="sm:col-span-4">
                        <label class="block text-[11px] font-semibold text-slate-500">Catalogue</label>
                        <select
                          [name]="'catalog-' + idx"
                          [ngModel]="line.catalogItemId ?? ''"
                          (ngModelChange)="onCatalogSelect(idx, $event)"
                          class="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                        >
                          <option value="">— Ligne libre —</option>
                          @for (cat of catalogItems(); track cat.id) {
                            <option [value]="cat.id">
                              {{ cat.code ? '[' + cat.code + '] ' : '' }}{{ cat.name }} ({{ formatAmount(cat.unitPrice) }})
                            </option>
                          }
                        </select>
                      </div>

                      <div class="sm:col-span-6">
                        <label class="block text-[11px] font-semibold text-slate-500">Désignation *</label>
                        <input
                          type="text"
                          [name]="'desc-' + idx"
                          [ngModel]="line.description"
                          (ngModelChange)="updateLine(idx, 'description', $event)"
                          placeholder="Ex. Abonnement maintenance mensuelle"
                          required
                          class="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                        />
                      </div>

                      <div class="sm:col-span-2">
                        <label class="block text-[11px] font-semibold text-slate-500">Unité</label>
                        <input
                          type="text"
                          [name]="'unit-' + idx"
                          [ngModel]="line.unit"
                          (ngModelChange)="updateLine(idx, 'unit', $event)"
                          class="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div class="grid grid-cols-2 sm:grid-cols-5 gap-3 items-end">
                      <div>
                        <label class="block text-[11px] font-semibold text-slate-500">Quantité *</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          [name]="'qty-' + idx"
                          [ngModel]="line.quantity"
                          (ngModelChange)="updateLine(idx, 'quantity', +$event)"
                          class="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm money focus:border-indigo-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label class="block text-[11px] font-semibold text-slate-500">PU HT ({{ currency() }}) *</label>
                        <input
                          type="number"
                          step="0.001"
                          min="0"
                          [name]="'price-' + idx"
                          [ngModel]="line.unitPrice"
                          (ngModelChange)="updateLine(idx, 'unitPrice', +$event)"
                          class="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm money focus:border-indigo-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label class="block text-[11px] font-semibold text-slate-500">Remise (%)</label>
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          max="100"
                          [name]="'disc-' + idx"
                          [ngModel]="line.discountRate"
                          (ngModelChange)="updateLine(idx, 'discountRate', +$event)"
                          class="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm money focus:border-indigo-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label class="block text-[11px] font-semibold text-slate-500">TVA (%)</label>
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          max="100"
                          [name]="'vat-' + idx"
                          [ngModel]="line.vatRate"
                          (ngModelChange)="updateLine(idx, 'vatRate', +$event)"
                          class="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm money focus:border-indigo-500 focus:outline-none"
                        />
                      </div>

                      <div class="text-right pb-1.5">
                        <p class="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Total TTC</p>
                        <p class="text-sm font-bold text-slate-900 money">
                          {{ formatAmount(lineTotal(line)) }}
                        </p>
                      </div>
                    </div>

                    @if (attemptedSubmit() && lineValidationError(line); as lineErr) {
                      <p class="text-xs font-medium text-rose-600">{{ lineErr }}</p>
                    }
                  </div>
                }
              </div>
            </div>

            <!-- Notes -->
            <div class="card-fintech rounded-2xl p-6">
              <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Notes de facturation
              </label>
              <textarea
                rows="2"
                name="notes"
                [ngModel]="notes()"
                (ngModelChange)="notes.set($event)"
                placeholder="Référence bon de commande, modalités de règlement..."
                class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
              ></textarea>
            </div>
          </div>

          <!-- Right 4 columns: Sticky Financial Summary -->
          <div class="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
            <div class="card-fintech rounded-2xl overflow-hidden">
              <div class="bg-[#0b1120] px-5 py-4 text-white flex items-center justify-between">
                <span class="font-display text-sm font-bold">Récapitulatif Facture</span>
                <span class="rounded-md bg-white/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-indigo-200">
                  {{ currency() }}
                </span>
              </div>

              <div class="p-5 space-y-3 text-sm">
                <div class="flex justify-between text-slate-600">
                  <span>Sous-total HT</span>
                  <span class="font-semibold text-slate-900 money">{{ formatAmount(totals().subtotalAmount) }}</span>
                </div>

                @if (totals().discountAmount > 0) {
                  <div class="flex justify-between text-emerald-700 text-xs">
                    <span>Remises accordées</span>
                    <span class="font-semibold money">-{{ formatAmount(totals().discountAmount) }}</span>
                  </div>
                }

                @if (totals().vatBreakdown.length > 0) {
                  <div class="pt-2 border-t border-slate-100 space-y-1.5">
                    @for (vat of totals().vatBreakdown; track vat.rate) {
                      <div class="flex justify-between text-slate-500 text-xs">
                        <span>TVA {{ vat.rate }}% (base {{ formatAmount(vat.baseAmount) }})</span>
                        <span class="font-medium text-slate-700 money">{{ formatAmount(vat.vatAmount) }}</span>
                      </div>
                    }
                  </div>
                }

                @if (totals().stampDutyAmount > 0) {
                  <div class="flex justify-between text-slate-600 text-xs">
                    <span>Timbre fiscal</span>
                    <span class="font-semibold text-slate-800 money">{{ formatAmount(totals().stampDutyAmount) }}</span>
                  </div>
                }

                <div class="pt-3 border-t border-slate-200 flex justify-between items-baseline">
                  <span class="font-semibold text-slate-900">Net à payer TTC</span>
                  <span class="font-display text-2xl font-bold text-indigo-700 money">
                    {{ formatAmount(totals().totalAmount) }}
                  </span>
                </div>

                <div class="pt-4 space-y-2">
                  @if (attemptedSubmit() && !canSubmit()) {
                    <p class="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 ring-1 ring-rose-200">
                      Veuillez corriger les champs en rouge avant d'enregistrer.
                    </p>
                  }
                  @if (invoiceId()) {
                    <button
                      type="submit"
                      [disabled]="saving()"
                      class="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 active:scale-[0.98] disabled:opacity-50 transition-all cursor-pointer"
                    >
                      <lucide-icon [img]="SaveIcon" class="w-4 h-4" />
                      <span>{{ saving() ? 'Enregistrement...' : 'Mettre à jour le brouillon' }}</span>
                    </button>
                  } @else {
                    <button
                      type="button"
                      (click)="onSave(true)"
                      [disabled]="saving()"
                      class="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 active:scale-[0.98] disabled:opacity-50 transition-all cursor-pointer"
                    >
                      <lucide-icon [img]="CheckCircle2Icon" class="w-4 h-4" />
                      <span>{{ saving() ? 'Émission...' : 'Créer & Émettre immédiatement' }}</span>
                    </button>
                    <button
                      type="submit"
                      [disabled]="saving()"
                      class="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-all cursor-pointer"
                    >
                      <lucide-icon [img]="SaveIcon" class="w-3.5 h-3.5" />
                      <span>Enregistrer en brouillon</span>
                    </button>
                  }
                  <a
                    [routerLink]="invoiceId() ? ['/app/invoices', invoiceId()] : ['/app/invoices']"
                    class="w-full inline-flex items-center justify-center rounded-xl px-4 py-2 text-xs font-semibold text-slate-500 hover:bg-slate-100 transition-colors"
                  >
                    Annuler
                  </a>
                </div>
              </div>
            </div>
          </div>
        </form>
      }
    </div>
  `,
})
export class InvoiceEditorComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly clientsService = inject(ClientsService);
  private readonly catalogService = inject(CatalogService);
  private readonly settingsService = inject(SettingsService);
  private readonly invoicesService = inject(InvoicesService);
  private readonly notifications = inject(NotificationsService);

  protected readonly ArrowLeftIcon = ArrowLeft;
  protected readonly PlusIcon = Plus;
  protected readonly Trash2Icon = Trash2;
  protected readonly SaveIcon = Save;
  protected readonly CheckCircle2Icon = CheckCircle2;
  protected readonly AlertCircleIcon = AlertCircle;

  protected readonly invoiceId = signal<string | null>(null);
  protected readonly invoiceNumber = signal('');
  protected readonly clients = signal<Client[]>([]);
  protected readonly catalogItems = signal<CatalogItem[]>([]);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly clientId = signal('');
  protected readonly issueDate = signal(todayIsoDate());
  protected readonly dueDate = signal(addDaysIsoDate(todayIsoDate(), 30));
  protected readonly currency = signal(this.authService.tenant()?.defaultCurrency ?? 'TND');
  protected readonly stampDutyAmount = signal(0);
  protected readonly notes = signal('');
  protected readonly lines = signal<EditableDocumentLine[]>([this.createEmptyLine()]);
  protected readonly attemptedSubmit = signal(false);

  private tenantDefaultTermsDays = 30;

  protected readonly totals = computed(() =>
    computeDocumentTotals(this.lines(), this.stampDutyAmount(), this.currency()),
  );

  protected readonly dateOrderError = computed(() => {
    if (this.issueDate() && this.dueDate() && this.dueDate() < this.issueDate()) {
      return 'La date d’échéance doit être postérieure ou égale à la date d’émission.';
    }
    return null;
  });

  protected readonly canSubmit = computed(
    () =>
      Boolean(this.clientId()) &&
      !this.dateOrderError() &&
      this.stampDutyAmount() >= 0 &&
      this.lines().length > 0 &&
      this.lines().every((l) => !this.lineValidationError(l)),
  );

  protected lineValidationError(line: EditableDocumentLine): string | null {
    if (!line.description.trim()) return 'La désignation de cette ligne est obligatoire.';
    if (!(Number(line.quantity) > 0)) return 'La quantité doit être strictement supérieure à 0.';
    if (Number(line.unitPrice) < 0) return 'Le prix unitaire HT ne peut pas être négatif.';
    if (Number(line.discountRate) < 0 || Number(line.discountRate) > 100) {
      return 'La remise doit être comprise entre 0 % et 100 %.';
    }
    if (Number(line.vatRate) < 0 || Number(line.vatRate) > 100) {
      return 'La TVA doit être comprise entre 0 % et 100 %.';
    }
    return null;
  }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    this.invoiceId.set(id);
    this.loading.set(true);

    forkJoin({
      clients: this.clientsService.getClients('', 1, 100),
      catalog: this.catalogService.getAll('', true, 1, 100),
      tenant: this.settingsService.getCurrentTenant(),
    }).subscribe({
      next: ({ clients, catalog, tenant }) => {
        this.clients.set(clients.items);
        this.catalogItems.set(catalog.items);
        this.tenantDefaultTermsDays = tenant.defaultPaymentTermsDays;

        if (id) {
          this.invoicesService.getById(id).subscribe({
            next: (inv) => {
              if (inv.isLocked || inv.status !== 'Draft') {
                this.errorMessage.set('Cette facture est verrouillée et ne peut plus être modifiée.');
                this.loading.set(false);
                return;
              }
              this.invoiceNumber.set(inv.invoiceNumber);
              this.clientId.set(inv.clientId);
              this.issueDate.set(inv.issueDate);
              this.dueDate.set(inv.dueDate);
              this.currency.set(inv.currency);
              this.stampDutyAmount.set(inv.stampDutyAmount);
              this.notes.set(inv.notes ?? '');
              this.lines.set(
                inv.items.map((item) => ({
                  catalogItemId: item.catalogItemId,
                  description: item.description,
                  unit: item.unit,
                  quantity: item.quantity,
                  unitPrice: item.unitPrice,
                  discountRate: item.discountRate,
                  vatRate: item.vatRate,
                })),
              );
              this.loading.set(false);
            },
            error: (err) => {
              this.errorMessage.set(extractApiErrorMessage(err));
              this.loading.set(false);
            },
          });
        } else {
          this.currency.set(tenant.defaultCurrency);
          this.stampDutyAmount.set(tenant.stampDutyAmount);
          this.dueDate.set(addDaysIsoDate(this.issueDate(), tenant.defaultPaymentTermsDays));
          this.lines.set([
            {
              ...this.createEmptyLine(),
              vatRate: tenant.defaultVatRate,
            },
          ]);
          if (clients.items.length > 0) {
            this.onClientChange(clients.items[0].id);
          }
          this.loading.set(false);
        }
      },
      error: (err) => {
        this.errorMessage.set(extractApiErrorMessage(err));
        this.loading.set(false);
      },
    });
  }

  protected onClientChange(id: string): void {
    this.clientId.set(id);
    if (!this.invoiceId()) {
      const client = this.clients().find((c) => c.id === id);
      const terms = client?.defaultPaymentTermsDays ?? this.tenantDefaultTermsDays;
      this.dueDate.set(addDaysIsoDate(this.issueDate(), terms));
    }
  }

  protected addLine(): void {
    this.lines.update((current) => [...current, this.createEmptyLine()]);
  }

  protected removeLine(index: number): void {
    if (this.lines().length <= 1) return;
    this.lines.update((current) => current.filter((_, i) => i !== index));
  }

  protected onCatalogSelect(index: number, catalogItemId: string): void {
    if (!catalogItemId) {
      this.updateLine(index, 'catalogItemId', null);
      return;
    }

    const found = this.catalogItems().find((c) => c.id === catalogItemId);
    if (!found) return;

    this.lines.update((current) =>
      current.map((line, i) =>
        i === index
          ? {
              ...line,
              catalogItemId: found.id,
              description: found.name,
              unit: found.unit,
              unitPrice: found.unitPrice,
              vatRate: found.defaultVatRate,
            }
          : line,
      ),
    );
  }

  protected updateLine<K extends keyof EditableDocumentLine>(
    index: number,
    field: K,
    value: EditableDocumentLine[K],
  ): void {
    this.lines.update((current) =>
      current.map((line, i) => (i === index ? { ...line, [field]: value } : line)),
    );
  }

  protected lineTotal(line: EditableDocumentLine): number {
    return computeLineAmounts(line, this.currency()).lineTotal;
  }

  protected formatAmount(amount: number): string {
    return formatMoney(amount, this.currency());
  }

  protected onSave(issueImmediately: boolean): void {
    this.attemptedSubmit.set(true);
    if (!this.canSubmit() || this.saving()) return;

    this.saving.set(true);
    this.errorMessage.set(null);

    const items: DocumentLineInput[] = this.lines().map((l) => ({
      catalogItemId: l.catalogItemId || null,
      description: l.description.trim(),
      unit: l.unit.trim() || 'unité',
      quantity: Number(l.quantity),
      unitPrice: Number(l.unitPrice),
      discountRate: Number(l.discountRate) || 0,
      vatRate: Number(l.vatRate) || 0,
    }));

    const id = this.invoiceId();
    const request$ = id
      ? this.invoicesService.update(id, {
          clientId: this.clientId(),
          issueDate: this.issueDate(),
          dueDate: this.dueDate(),
          currency: this.currency(),
          stampDutyAmount: Number(this.stampDutyAmount()) || 0,
          notes: this.notes().trim() || null,
          items,
        })
      : this.invoicesService.create({
          clientId: this.clientId(),
          issueDate: this.issueDate(),
          dueDate: this.dueDate(),
          currency: this.currency(),
          stampDutyAmount: Number(this.stampDutyAmount()) || 0,
          notes: this.notes().trim() || null,
          issueImmediately,
          items,
        });

    request$.subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.notifications.notifyLocal(
          id
            ? 'Facture mise à jour'
            : issueImmediately
              ? 'Facture émise et verrouillée'
              : 'Brouillon de facture créé',
          `La facture ${saved.invoiceNumber} a été enregistrée.`,
        );
        void this.router.navigate(['/app/invoices', saved.id]);
      },
      error: (err) => {
        this.saving.set(false);
        this.errorMessage.set(extractApiErrorMessage(err));
      },
    });
  }

  private createEmptyLine(): EditableDocumentLine {
    return {
      catalogItemId: null,
      description: '',
      unit: 'unité',
      quantity: 1,
      unitPrice: 0,
      discountRate: 0,
      vatRate: this.authService.tenant()?.defaultVatRate ?? 19,
    };
  }
}
