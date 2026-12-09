import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  AlertCircle,
  ArrowLeft,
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
import { NotificationsService } from '../../core/services/notifications.service';
import { QuotesService } from '../../core/services/quotes.service';
import {
  EditableDocumentLine,
  addDaysIsoDate,
  computeDocumentTotals,
  computeLineAmounts,
  todayIsoDate,
} from '../../core/utils/document-calculations.utils';
import { formatMoney } from '../../core/utils/format.utils';

@Component({
  selector: 'app-quote-editor',
  imports: [FormsModule, RouterLink, LucideAngularModule],
  template: `
    <div class="max-w-7xl mx-auto space-y-6">
      <div>
        <a
          [routerLink]="quoteId() ? ['/app/quotes', quoteId()] : ['/app/quotes']"
          class="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-500"
        >
          <lucide-icon [img]="ArrowLeftIcon" class="w-3.5 h-3.5" />
          <span>Retour aux devis</span>
        </a>
        <h1 class="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900">
          {{ quoteId() ? 'Modifier le devis ' + quoteNumber() : 'Nouveau devis commercial' }}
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
        <form (ngSubmit)="onSave()" class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <!-- Left 8 columns: Form & Lines -->
          <div class="lg:col-span-8 space-y-5">
            <!-- Metadata card -->
            <div class="card-fintech rounded-2xl p-6 space-y-4">
              <h2 class="text-xs font-bold uppercase tracking-wider text-slate-500">
                1. Destinataire &amp; Validité
              </h2>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div class="sm:col-span-2">
                  <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                    Client *
                  </label>
                  <select
                    name="clientId"
                    [ngModel]="clientId()"
                    (ngModelChange)="clientId.set($event)"
                    required
                    class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
                  >
                    <option value="" disabled>— Sélectionner un client —</option>
                    @for (client of clients(); track client.id) {
                      <option [value]="client.id">{{ client.companyName }} ({{ client.email }})</option>
                    }
                  </select>
                  @if (clients().length === 0) {
                    <p class="mt-1 text-xs text-amber-700">
                      Aucun client trouvé.
                      <a routerLink="/app/clients" class="underline font-semibold">Créer un client</a>
                    </p>
                  }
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
                    Valide jusqu'au *
                  </label>
                  <input
                    type="date"
                    name="validUntil"
                    [ngModel]="validUntil()"
                    (ngModelChange)="validUntil.set($event)"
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
              </div>
            </div>

            <!-- Multi-line editor -->
            <div class="card-fintech rounded-2xl p-6 space-y-4">
              <div class="flex items-center justify-between gap-2">
                <div>
                  <h2 class="text-xs font-bold uppercase tracking-wider text-slate-500">
                    2. Prestations &amp; Lignes ({{ lines().length }})
                  </h2>
                  <p class="mt-0.5 text-xs text-slate-500">
                    Piochez dans votre catalogue ou saisissez une ligne libre.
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
                        title="Supprimer cette ligne"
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
                          placeholder="Ex. Développement module facturation"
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

            <!-- Notes & Terms -->
            <div class="card-fintech rounded-2xl p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Notes client
                </label>
                <textarea
                  rows="3"
                  name="notes"
                  [ngModel]="notes()"
                  (ngModelChange)="notes.set($event)"
                  placeholder="Informations affichées sur le PDF du devis..."
                  class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
                ></textarea>
              </div>
              <div>
                <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Conditions particulières
                </label>
                <textarea
                  rows="3"
                  name="terms"
                  [ngModel]="termsAndConditions()"
                  (ngModelChange)="termsAndConditions.set($event)"
                  placeholder="Ex. Acompte de 30% à la commande, solde à 30 jours..."
                  class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
                ></textarea>
              </div>
            </div>
          </div>

          <!-- Right 4 columns: Sticky Financial Summary -->
          <div class="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
            <div class="card-fintech rounded-2xl overflow-hidden">
              <div class="bg-[#0b1120] px-5 py-4 text-white flex items-center justify-between">
                <span class="font-display text-sm font-bold">Récapitulatif Devis</span>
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
                  <button
                    type="submit"
                    [disabled]="saving()"
                    class="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 active:scale-[0.98] disabled:opacity-50 transition-all cursor-pointer"
                  >
                    <lucide-icon [img]="SaveIcon" class="w-4 h-4" />
                    <span>
                      {{ saving() ? 'Enregistrement...' : quoteId() ? 'Mettre à jour le devis' : 'Créer le devis (brouillon)' }}
                    </span>
                  </button>
                  <a
                    [routerLink]="quoteId() ? ['/app/quotes', quoteId()] : ['/app/quotes']"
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
export class QuoteEditorComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly clientsService = inject(ClientsService);
  private readonly catalogService = inject(CatalogService);
  private readonly quotesService = inject(QuotesService);
  private readonly notifications = inject(NotificationsService);

  protected readonly ArrowLeftIcon = ArrowLeft;
  protected readonly PlusIcon = Plus;
  protected readonly Trash2Icon = Trash2;
  protected readonly SaveIcon = Save;
  protected readonly AlertCircleIcon = AlertCircle;

  protected readonly quoteId = signal<string | null>(null);
  protected readonly quoteNumber = signal<string>('');
  protected readonly clients = signal<Client[]>([]);
  protected readonly catalogItems = signal<CatalogItem[]>([]);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly clientId = signal('');
  protected readonly issueDate = signal(todayIsoDate());
  protected readonly validUntil = signal(addDaysIsoDate(todayIsoDate(), 30));
  protected readonly currency = signal(this.authService.tenant()?.defaultCurrency ?? 'TND');
  protected readonly notes = signal('');
  protected readonly termsAndConditions = signal('');
  protected readonly lines = signal<EditableDocumentLine[]>([this.createEmptyLine()]);
  protected readonly attemptedSubmit = signal(false);

  protected readonly totals = computed(() =>
    computeDocumentTotals(this.lines(), 0, this.currency()),
  );

  protected readonly dateOrderError = computed(() => {
    if (this.issueDate() && this.validUntil() && this.validUntil() < this.issueDate()) {
      return 'La date de validité doit être postérieure ou égale à la date d’émission.';
    }
    return null;
  });

  protected readonly canSubmit = computed(
    () =>
      Boolean(this.clientId()) &&
      !this.dateOrderError() &&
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
    this.quoteId.set(id);
    this.loading.set(true);

    forkJoin({
      clients: this.clientsService.getClients('', 1, 100),
      catalog: this.catalogService.getAll('', true, 1, 100),
    }).subscribe({
      next: ({ clients, catalog }) => {
        this.clients.set(clients.items);
        this.catalogItems.set(catalog.items);

        if (id) {
          this.quotesService.getById(id).subscribe({
            next: (quote) => {
              if (quote.status !== 'Draft') {
                this.errorMessage.set('Seuls les devis en brouillon peuvent être modifiés.');
                this.loading.set(false);
                return;
              }
              this.quoteNumber.set(quote.quoteNumber);
              this.clientId.set(quote.clientId);
              this.issueDate.set(quote.issueDate);
              this.validUntil.set(quote.validUntil);
              this.currency.set(quote.currency);
              this.notes.set(quote.notes ?? '');
              this.termsAndConditions.set(quote.termsAndConditions ?? '');
              this.lines.set(
                quote.items.map((item) => ({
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
          if (clients.items.length > 0 && !this.clientId()) {
            this.clientId.set(clients.items[0].id);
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

  protected onSave(): void {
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

    const id = this.quoteId();
    const request$ = id
      ? this.quotesService.update(id, {
          clientId: this.clientId(),
          issueDate: this.issueDate(),
          validUntil: this.validUntil(),
          currency: this.currency(),
          notes: this.notes().trim() || null,
          termsAndConditions: this.termsAndConditions().trim() || null,
          items,
        })
      : this.quotesService.create({
          clientId: this.clientId(),
          issueDate: this.issueDate(),
          validUntil: this.validUntil(),
          currency: this.currency(),
          notes: this.notes().trim() || null,
          termsAndConditions: this.termsAndConditions().trim() || null,
          items,
        });

    request$.subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.notifications.notifyLocal(
          id ? 'Devis mis à jour' : 'Devis créé',
          `Le devis ${saved.quoteNumber} a été enregistré.`,
        );
        void this.router.navigate(['/app/quotes', saved.id]);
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
