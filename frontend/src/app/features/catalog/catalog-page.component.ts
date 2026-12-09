import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Loader2,
  LucideAngularModule,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-angular';
import { EMPTY, Subject, catchError, debounceTime, distinctUntilChanged, switchMap, tap } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { CatalogItem, extractApiErrorMessage } from '../../core/models/api.models';
import { CatalogService } from '../../core/services/catalog.service';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';
import { NotificationsService } from '../../core/services/notifications.service';
import { formatMoney } from '../../core/utils/format.utils';
import { getControlError, isControlInvalid } from '../../core/utils/form-validation.utils';
import { SlideOverDrawerComponent } from '../../shared/components/slide-over-drawer.component';

@Component({
  selector: 'app-catalog-page',
  imports: [FormsModule, ReactiveFormsModule, LucideAngularModule, SlideOverDrawerComponent],
  template: `
    <div class="max-w-6xl mx-auto space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 class="font-display text-2xl font-bold tracking-tight text-slate-900">
            Catalogue Produits &amp; Services
          </h1>
          <p class="mt-1 text-sm text-slate-500">
            Référentiel tarifaire HT réutilisable en 1 clic dans vos devis et factures
            · <span class="money font-medium">{{ totalCount() }}</span> article{{ totalCount() > 1 ? 's' : '' }}.
          </p>
        </div>

        <button
          type="button"
          (click)="openCreateForm()"
          class="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 active:scale-[0.98] transition-all cursor-pointer"
        >
          <lucide-icon [img]="PlusIcon" class="w-4 h-4" />
          <span>Nouvel article</span>
        </button>
      </div>

      @if (errorMessage()) {
        <div class="flex items-start gap-2.5 rounded-xl bg-rose-50 p-3.5 text-sm text-rose-700 ring-1 ring-rose-200 animate-fade-up">
          <lucide-icon [img]="AlertCircleIcon" class="w-4 h-4 mt-0.5 shrink-0" />
          <span>{{ errorMessage() }}</span>
        </div>
      }

      <!-- Slide-Over Drawer for Create / Edit -->
      <app-slide-over-drawer
        [open]="showForm()"
        [title]="editingItemId() ? 'Modifier un article' : 'Nouvel article catalogue'"
        subtitle="Définissez le tarif HT, l'unité et le taux de TVA par défaut."
        (closed)="closeForm()"
      >
        <form [formGroup]="itemForm" (ngSubmit)="onSaveItem()" novalidate class="space-y-5">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Code / SKU
              </label>
              <input
                type="text"
                formControlName="code"
                placeholder="Ex. DEV-DAY"
                [class.border-rose-400]="isInvalid(itemForm.controls.code)"
                class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-mono focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
              />
              @if (controlError(itemForm.controls.code); as err) {
                <p class="mt-1 text-xs font-medium text-rose-600">{{ err }}</p>
              }
            </div>

            <div>
              <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Unité *
              </label>
              <select
                formControlName="unit"
                class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
              >
                <option value="unité">unité</option>
                <option value="jour">jour</option>
                <option value="heure">heure</option>
                <option value="forfait">forfait</option>
                <option value="mois">mois</option>
              </select>
            </div>

            <div class="sm:col-span-2">
              <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Désignation *
              </label>
              <input
                type="text"
                formControlName="name"
                placeholder="Ex. Développement Full-Stack Senior"
                [class.border-rose-400]="isInvalid(itemForm.controls.name)"
                class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
              />
              @if (controlError(itemForm.controls.name); as err) {
                <p class="mt-1 text-xs font-medium text-rose-600">{{ err }}</p>
              }
            </div>

            <div>
              <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Prix unitaire HT ({{ currency() }}) *
              </label>
              <input
                type="number"
                step="0.001"
                min="0"
                formControlName="unitPrice"
                [class.border-rose-400]="isInvalid(itemForm.controls.unitPrice)"
                class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm money focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
              />
              @if (controlError(itemForm.controls.unitPrice); as err) {
                <p class="mt-1 text-xs font-medium text-rose-600">{{ err }}</p>
              }
            </div>

            <div>
              <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                TVA par défaut (%) *
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                max="100"
                formControlName="defaultVatRate"
                [class.border-rose-400]="isInvalid(itemForm.controls.defaultVatRate)"
                class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm money focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
              />
              @if (controlError(itemForm.controls.defaultVatRate); as err) {
                <p class="mt-1 text-xs font-medium text-rose-600">{{ err }}</p>
              }
            </div>

            @if (editingItemId()) {
              <div class="sm:col-span-2">
                <label class="inline-flex items-center gap-2.5 text-sm font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    formControlName="isActive"
                    class="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>Article actif (proposé dans les éditeurs de devis et factures)</span>
                </label>
              </div>
            }

            <div class="sm:col-span-2">
              <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Description détaillée
              </label>
              <textarea
                rows="3"
                formControlName="description"
                placeholder="Détails optionnels affichés dans le catalogue..."
                class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
              ></textarea>
            </div>
          </div>

          <div class="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              (click)="closeForm()"
              class="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              [disabled]="saving()"
              class="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 active:scale-[0.98] disabled:opacity-50 transition-all cursor-pointer"
            >
              {{ saving() ? 'Enregistrement...' : editingItemId() ? 'Mettre à jour' : 'Créer l’article' }}
            </button>
          </div>
        </form>
      </app-slide-over-drawer>

      <!-- Table Card -->
      <div class="card-fintech rounded-2xl overflow-hidden">
        <!-- Real-time Search & Active Toggle -->
        <div class="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div class="relative flex-1 min-w-[220px] max-w-md">
            <div class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
              <lucide-icon [img]="SearchIcon" class="w-4 h-4" />
            </div>
            <input
              type="text"
              [ngModel]="searchTerm()"
              (ngModelChange)="onSearchInput($event)"
              placeholder="Rechercher par code, nom ou description..."
              class="block w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-10 py-2 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
            />
            <div class="absolute inset-y-0 right-0 flex items-center pr-2.5">
              @if (searching()) {
                <lucide-icon [img]="Loader2Icon" class="w-4 h-4 text-indigo-500 animate-spin" />
              } @else if (searchTerm()) {
                <button
                  type="button"
                  (click)="clearSearch()"
                  aria-label="Effacer la recherche"
                  class="rounded-lg p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-600 cursor-pointer"
                >
                  <lucide-icon [img]="XIcon" class="w-3.5 h-3.5" />
                </button>
              }
            </div>
          </div>

          <label class="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              [(ngModel)]="activeOnly"
              (change)="onFilterChange()"
              class="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>Actifs uniquement</span>
          </label>
        </div>

        @if (initialLoading()) {
          <div class="p-6 space-y-3">
            @for (row of [1, 2, 3, 4]; track row) {
              <div class="flex items-center justify-between gap-4">
                <div class="space-y-2 flex-1">
                  <div class="h-3.5 w-56 rounded skeleton-shimmer"></div>
                  <div class="h-3 w-40 rounded skeleton-shimmer"></div>
                </div>
                <div class="h-4 w-24 rounded skeleton-shimmer"></div>
              </div>
            }
          </div>
        } @else if (items().length === 0) {
          <div class="p-14 text-center">
            <div class="mx-auto h-12 w-12 rounded-2xl bg-indigo-50 text-indigo-500 ring-1 ring-indigo-100 flex items-center justify-center">
              <lucide-icon [img]="PackageIcon" class="w-6 h-6" />
            </div>
            <h3 class="mt-3 text-sm font-bold text-slate-900">Aucun article trouvé</h3>
            <p class="mt-1 text-xs text-slate-500 max-w-xs mx-auto">
              @if (searchTerm().trim()) {
                Aucun produit ou service ne correspond à « {{ searchTerm() }} ».
              } @else {
                Créez vos prestations et produits pour accélérer la saisie de vos devis et factures.
              }
            </p>
            @if (!searchTerm().trim()) {
              <button
                type="button"
                (click)="openCreateForm()"
                class="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
              >
                <lucide-icon [img]="PlusIcon" class="w-4 h-4" />
                <span>Créer un article</span>
              </button>
            }
          </div>
        } @else {
          <div class="overflow-x-auto">
            <table class="min-w-full divide-y divide-slate-200/80 text-sm">
              <thead class="bg-slate-50/80 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th class="px-5 py-3.5">Code / Article</th>
                  <th class="px-5 py-3.5">Unité</th>
                  <th class="px-5 py-3.5 text-right">Tarif HT / TTC</th>
                  <th class="px-5 py-3.5 text-right">TVA</th>
                  <th class="px-5 py-3.5">Actif</th>
                  <th class="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 bg-white">
                @for (item of items(); track item.id) {
                  <tr class="hover:bg-slate-50/80 transition-colors" [class.opacity-60]="!item.isActive">
                    <td class="px-5 py-3.5">
                      <div class="flex items-center gap-2">
                        @if (item.code) {
                          <span class="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-mono font-semibold text-slate-700 ring-1 ring-slate-200/80">
                            {{ item.code }}
                          </span>
                        }
                        <span class="font-semibold text-slate-900">{{ item.name }}</span>
                      </div>
                      @if (item.description) {
                        <p class="mt-0.5 text-xs text-slate-500 line-clamp-1">{{ item.description }}</p>
                      }
                    </td>
                    <td class="px-5 py-3.5 text-slate-600 text-xs">{{ item.unit }}</td>
                    <td class="px-5 py-3.5 text-right money">
                      <p class="font-semibold text-slate-900">{{ formatAmount(item.unitPrice) }}</p>
                      <p class="text-[11px] text-slate-400">
                        TTC {{ formatAmount(item.unitPrice * (1 + item.defaultVatRate / 100)) }}
                      </p>
                    </td>
                    <td class="px-5 py-3.5 text-right text-slate-600 text-xs money">
                      {{ item.defaultVatRate }}%
                    </td>
                    <td class="px-5 py-3.5">
                      <button
                        type="button"
                        role="switch"
                        [attr.aria-checked]="item.isActive"
                        (click)="onToggleActive(item)"
                        [title]="item.isActive ? 'Désactiver cet article' : 'Réactiver cet article'"
                        class="relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors duration-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                        [class]="item.isActive ? 'bg-emerald-500' : 'bg-slate-300'"
                      >
                        <span
                          class="pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition duration-200 mt-0.5"
                          [class]="item.isActive ? 'translate-x-4.5' : 'translate-x-0.5'"
                        ></span>
                      </button>
                    </td>
                    <td class="px-5 py-3.5 text-right whitespace-nowrap space-x-1">
                      <button
                        type="button"
                        (click)="openEditForm(item)"
                        class="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                      >
                        <lucide-icon [img]="PencilIcon" class="w-3.5 h-3.5" />
                        <span>Modifier</span>
                      </button>
                      @if (authService.isAdmin()) {
                        <button
                          type="button"
                          (click)="onDeleteItem(item)"
                          class="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <lucide-icon [img]="Trash2Icon" class="w-3.5 h-3.5" />
                          <span>Archiver</span>
                        </button>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          @if (totalPages() > 1) {
            <div class="px-5 py-3.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
              <span class="money">Page {{ page() }} sur {{ totalPages() }} · {{ totalCount() }} résultats</span>
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  [disabled]="page() <= 1"
                  (click)="goToPage(page() - 1)"
                  class="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  <lucide-icon [img]="ChevronLeftIcon" class="w-3.5 h-3.5" />
                  <span>Précédent</span>
                </button>
                <button
                  type="button"
                  [disabled]="page() >= totalPages()"
                  (click)="goToPage(page() + 1)"
                  class="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  <span>Suivant</span>
                  <lucide-icon [img]="ChevronRightIcon" class="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          }
        }
      </div>
    </div>
  `,
})
export class CatalogPageComponent implements OnInit {
  protected readonly authService = inject(AuthService);
  private readonly catalogService = inject(CatalogService);
  private readonly notifications = inject(NotificationsService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly PlusIcon = Plus;
  protected readonly SearchIcon = Search;
  protected readonly Loader2Icon = Loader2;
  protected readonly XIcon = X;
  protected readonly PackageIcon = Package;
  protected readonly PencilIcon = Pencil;
  protected readonly Trash2Icon = Trash2;
  protected readonly AlertCircleIcon = AlertCircle;
  protected readonly ChevronLeftIcon = ChevronLeft;
  protected readonly ChevronRightIcon = ChevronRight;

  protected readonly items = signal<CatalogItem[]>([]);
  protected readonly totalCount = signal(0);
  protected readonly page = signal(1);
  protected readonly totalPages = signal(1);
  protected readonly initialLoading = signal(true);
  protected readonly searching = signal(false);
  protected readonly saving = signal(false);
  protected readonly showForm = signal(false);
  protected readonly editingItemId = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly searchTerm = signal('');

  protected readonly isInvalid = isControlInvalid;
  protected readonly controlError = getControlError;

  protected activeOnly = false;

  private readonly searchInput$ = new Subject<string>();
  private readonly loadTrigger$ = new Subject<void>();

  protected readonly itemForm = this.fb.nonNullable.group({
    code: ['', [Validators.maxLength(50)]],
    name: ['', [Validators.required, Validators.maxLength(200)]],
    description: ['', [Validators.maxLength(2000)]],
    unit: ['unité', [Validators.required, Validators.maxLength(30)]],
    unitPrice: [0, [Validators.required, Validators.min(0)]],
    defaultVatRate: [19, [Validators.required, Validators.min(0), Validators.max(100)]],
    isActive: [true],
  });

  constructor() {
    this.searchInput$
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => {
        this.page.set(1);
        this.loadTrigger$.next();
      });

    this.loadTrigger$
      .pipe(
        tap(() => {
          this.searching.set(true);
          this.errorMessage.set(null);
        }),
        switchMap(() =>
          this.catalogService.getAll(this.searchTerm(), this.activeOnly, this.page(), 20).pipe(
            catchError((err) => {
              this.searching.set(false);
              this.initialLoading.set(false);
              this.errorMessage.set(extractApiErrorMessage(err));
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((res) => {
        this.items.set(res.items);
        this.totalCount.set(res.totalCount);
        this.totalPages.set(Math.max(1, res.totalPages));
        this.searching.set(false);
        this.initialLoading.set(false);
      });
  }

  ngOnInit(): void {
    this.loadTrigger$.next();
  }

  protected currency(): string {
    return this.authService.tenant()?.defaultCurrency ?? 'TND';
  }

  protected formatAmount(amount: number): string {
    return formatMoney(amount, this.currency());
  }

  protected onSearchInput(value: string): void {
    this.searchTerm.set(value);
    this.searchInput$.next(value.trim());
  }

  protected clearSearch(): void {
    this.searchTerm.set('');
    this.page.set(1);
    this.loadTrigger$.next();
  }

  protected onFilterChange(): void {
    this.page.set(1);
    this.loadTrigger$.next();
  }

  protected goToPage(target: number): void {
    if (target < 1 || target > this.totalPages()) return;
    this.page.set(target);
    this.loadTrigger$.next();
  }

  protected openCreateForm(): void {
    const defaultVat = this.authService.tenant()?.defaultVatRate ?? 19;
    this.editingItemId.set(null);
    this.itemForm.reset({
      code: '',
      name: '',
      description: '',
      unit: 'unité',
      unitPrice: 0,
      defaultVatRate: defaultVat,
      isActive: true,
    });
    this.showForm.set(true);
  }

  protected openEditForm(item: CatalogItem): void {
    this.editingItemId.set(item.id);
    this.itemForm.reset({
      code: item.code ?? '',
      name: item.name,
      description: item.description ?? '',
      unit: item.unit,
      unitPrice: item.unitPrice,
      defaultVatRate: item.defaultVatRate,
      isActive: item.isActive,
    });
    this.showForm.set(true);
  }

  protected closeForm(): void {
    this.showForm.set(false);
    this.editingItemId.set(null);
  }

  protected onSaveItem(): void {
    if (this.itemForm.invalid) {
      this.itemForm.markAllAsTouched();
      return;
    }
    if (this.saving()) return;

    this.saving.set(true);
    this.errorMessage.set(null);

    const raw = this.itemForm.getRawValue();
    const editingId = this.editingItemId();

    const request$ = editingId
      ? this.catalogService.update(editingId, {
          name: raw.name.trim(),
          unitPrice: Number(raw.unitPrice),
          defaultVatRate: Number(raw.defaultVatRate),
          code: raw.code.trim() || null,
          description: raw.description.trim() || null,
          unit: raw.unit.trim() || 'unité',
          isActive: raw.isActive,
        })
      : this.catalogService.create({
          name: raw.name.trim(),
          unitPrice: Number(raw.unitPrice),
          defaultVatRate: Number(raw.defaultVatRate),
          code: raw.code.trim() || null,
          description: raw.description.trim() || null,
          unit: raw.unit.trim() || 'unité',
        });

    request$.subscribe({
      next: () => {
        this.saving.set(false);
        this.notifications.notifyLocal(
          editingId ? 'Article mis à jour' : 'Article créé',
          `${raw.name.trim()} a été enregistré dans le catalogue.`,
        );
        this.closeForm();
        this.loadTrigger$.next();
      },
      error: (err) => {
        this.saving.set(false);
        this.errorMessage.set(extractApiErrorMessage(err));
      },
    });
  }

  protected onToggleActive(item: CatalogItem): void {
    this.errorMessage.set(null);
    this.catalogService
      .update(item.id, {
        name: item.name,
        unitPrice: item.unitPrice,
        defaultVatRate: item.defaultVatRate,
        code: item.code,
        description: item.description,
        unit: item.unit,
        isActive: !item.isActive,
      })
      .subscribe({
        next: () => this.loadTrigger$.next(),
        error: (err) => this.errorMessage.set(extractApiErrorMessage(err)),
      });
  }

  protected async onDeleteItem(item: CatalogItem): Promise<void> {
    const confirmed = await this.confirmDialog.confirm({
      title: `Archiver ${item.name} ?`,
      message:
        'Cet article sera retiré du catalogue actif (soft delete). Les lignes déjà présentes sur vos anciens devis et factures resteront intactes.',
      confirmLabel: 'Archiver l’article',
      variant: 'danger',
    });

    if (!confirmed) return;

    this.errorMessage.set(null);
    this.catalogService.delete(item.id).subscribe({
      next: () => {
        this.notifications.notifyLocal('Article archivé', `${item.name} a été archivé.`);
        this.loadTrigger$.next();
      },
      error: (err) => this.errorMessage.set(extractApiErrorMessage(err)),
    });
  }
}
