import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  LucideAngularModule,
  Package,
  Pencil,
  Plus,
  Power,
  Search,
  Trash2,
  X,
} from 'lucide-angular';
import { AuthService } from '../../core/auth/auth.service';
import { CatalogItem, extractApiErrorMessage } from '../../core/models/api.models';
import { CatalogService } from '../../core/services/catalog.service';
import { NotificationsService } from '../../core/services/notifications.service';
import { formatMoney } from '../../core/utils/format.utils';

@Component({
  selector: 'app-catalog-page',
  imports: [FormsModule, ReactiveFormsModule, LucideAngularModule],
  template: `
    <div class="max-w-6xl mx-auto space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-slate-900">Catalogue Produits &amp; Services</h1>
          <p class="mt-1 text-sm text-slate-600">
            Référentiel tarifaire réutilisable dans vos devis et factures
            ({{ totalCount() }} article{{ totalCount() > 1 ? 's' : '' }}).
          </p>
        </div>

        <button
          type="button"
          (click)="openCreateForm()"
          class="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors cursor-pointer"
        >
          <lucide-icon [img]="showForm() && !editingItemId() ? XIcon : PlusIcon" class="w-4 h-4" />
          <span>{{ showForm() && !editingItemId() ? 'Fermer le formulaire' : 'Nouvel article' }}</span>
        </button>
      </div>

      @if (errorMessage()) {
        <div class="flex items-start gap-2.5 rounded-xl bg-red-50 p-3.5 text-sm text-red-700 ring-1 ring-red-200">
          <lucide-icon [img]="AlertCircleIcon" class="w-4 h-4 mt-0.5 shrink-0" />
          <span>{{ errorMessage() }}</span>
        </div>
      }

      @if (showForm()) {
        <form
          [formGroup]="itemForm"
          (ngSubmit)="onSaveItem()"
          class="bg-white rounded-2xl p-6 shadow-sm ring-1 ring-slate-200/80 space-y-4"
        >
          <div class="flex items-center justify-between">
            <h2 class="text-base font-semibold text-slate-900">
              {{ editingItemId() ? 'Modifier un article du catalogue' : 'Ajouter un produit ou service' }}
            </h2>
            <button
              type="button"
              (click)="closeForm()"
              class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
            >
              <lucide-icon [img]="XIcon" class="w-4 h-4" />
            </button>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label class="block text-sm font-medium text-slate-700">Code / SKU</label>
              <input
                type="text"
                formControlName="code"
                placeholder="Ex. DEV-DAY"
                class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-mono focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div class="sm:col-span-2 lg:col-span-3">
              <label class="block text-sm font-medium text-slate-700">Désignation *</label>
              <input
                type="text"
                formControlName="name"
                placeholder="Ex. Développement Full-Stack Senior"
                class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label class="block text-sm font-medium text-slate-700">Unité *</label>
              <select
                formControlName="unit"
                class="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="unité">unité</option>
                <option value="jour">jour</option>
                <option value="heure">heure</option>
                <option value="forfait">forfait</option>
                <option value="mois">mois</option>
              </select>
            </div>

            <div>
              <label class="block text-sm font-medium text-slate-700">
                Prix unitaire HT ({{ currency() }}) *
              </label>
              <input
                type="number"
                step="0.001"
                min="0"
                formControlName="unitPrice"
                class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label class="block text-sm font-medium text-slate-700">TVA par défaut (%) *</label>
              <input
                type="number"
                step="0.5"
                min="0"
                max="100"
                formControlName="defaultVatRate"
                class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            @if (editingItemId()) {
              <div class="flex items-end pb-2">
                <label class="inline-flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    formControlName="isActive"
                    class="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>Article actif</span>
                </label>
              </div>
            }

            <div class="sm:col-span-2 lg:col-span-4">
              <label class="block text-sm font-medium text-slate-700">Description détaillée</label>
              <textarea
                rows="2"
                formControlName="description"
                placeholder="Détails optionnels affichés lors de la sélection..."
                class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              ></textarea>
            </div>
          </div>

          <div class="flex justify-end gap-3 pt-2">
            <button
              type="button"
              (click)="closeForm()"
              class="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              [disabled]="itemForm.invalid || saving()"
              class="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              {{ saving() ? 'Enregistrement...' : editingItemId() ? 'Mettre à jour' : 'Créer l\'article' }}
            </button>
          </div>
        </form>
      }

      <div class="bg-white rounded-2xl shadow-sm ring-1 ring-slate-200/80 overflow-hidden">
        <div class="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div class="flex flex-wrap items-center gap-3 flex-1">
            <div class="relative flex-1 min-w-[220px] max-w-md">
              <div class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                <lucide-icon [img]="SearchIcon" class="w-4 h-4" />
              </div>
              <input
                type="text"
                [(ngModel)]="searchTerm"
                (keyup.enter)="onFilterChange()"
                placeholder="Rechercher par code, nom ou description..."
                class="block w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <button
              type="button"
              (click)="onFilterChange()"
              class="rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Filtrer
            </button>
          </div>

          <label class="inline-flex items-center gap-2 text-sm text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              [(ngModel)]="activeOnly"
              (change)="onFilterChange()"
              class="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>Actifs uniquement</span>
          </label>
        </div>

        @if (loading()) {
          <div class="p-10 text-center text-sm text-slate-500">Chargement du catalogue...</div>
        } @else if (items().length === 0) {
          <div class="p-12 text-center">
            <div class="mx-auto h-12 w-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
              <lucide-icon [img]="PackageIcon" class="w-6 h-6" />
            </div>
            <h3 class="mt-3 text-sm font-semibold text-slate-900">Aucun article dans le catalogue</h3>
            <p class="mt-1 text-sm text-slate-500">
              Créez vos prestations et produits pour accélérer la saisie de vos devis et factures.
            </p>
          </div>
        } @else {
          <div class="overflow-x-auto">
            <table class="min-w-full divide-y divide-slate-200 text-sm">
              <thead class="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th class="px-5 py-3.5">Code / Article</th>
                  <th class="px-5 py-3.5">Unité</th>
                  <th class="px-5 py-3.5 text-right">PU HT</th>
                  <th class="px-5 py-3.5 text-right">TVA</th>
                  <th class="px-5 py-3.5">Statut</th>
                  <th class="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 bg-white">
                @for (item of items(); track item.id) {
                  <tr class="hover:bg-slate-50/70" [class.opacity-60]="!item.isActive">
                    <td class="px-5 py-3.5">
                      <div class="flex items-center gap-2">
                        @if (item.code) {
                          <span class="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-mono font-semibold text-slate-700">
                            {{ item.code }}
                          </span>
                        }
                        <span class="font-semibold text-slate-900">{{ item.name }}</span>
                      </div>
                      @if (item.description) {
                        <p class="mt-0.5 text-xs text-slate-500 line-clamp-1">{{ item.description }}</p>
                      }
                    </td>
                    <td class="px-5 py-3.5 text-slate-600">{{ item.unit }}</td>
                    <td class="px-5 py-3.5 text-right font-semibold text-slate-900">
                      {{ formatAmount(item.unitPrice) }}
                    </td>
                    <td class="px-5 py-3.5 text-right text-slate-600">{{ item.defaultVatRate }}%</td>
                    <td class="px-5 py-3.5">
                      <span
                        class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset"
                        [class]="
                          item.isActive
                            ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                            : 'bg-slate-100 text-slate-600 ring-slate-200'
                        "
                      >
                        {{ item.isActive ? 'Actif' : 'Inactif' }}
                      </span>
                    </td>
                    <td class="px-5 py-3.5 text-right whitespace-nowrap space-x-1">
                      <button
                        type="button"
                        (click)="onToggleActive(item)"
                        [title]="item.isActive ? 'Désactiver' : 'Réactiver'"
                        class="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
                      >
                        <lucide-icon [img]="PowerIcon" class="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        (click)="openEditForm(item)"
                        class="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                      >
                        <lucide-icon [img]="PencilIcon" class="w-3.5 h-3.5" />
                        <span>Modifier</span>
                      </button>
                      @if (authService.isAdmin()) {
                        @if (confirmDeleteId() === item.id) {
                          <button
                            type="button"
                            (click)="onDeleteItem(item)"
                            class="inline-flex items-center rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
                          >
                            Confirmer
                          </button>
                          <button
                            type="button"
                            (click)="confirmDeleteId.set(null)"
                            class="inline-flex items-center rounded-lg px-2 py-1.5 text-xs text-slate-500 hover:bg-slate-100 cursor-pointer"
                          >
                            Annuler
                          </button>
                        } @else {
                          <button
                            type="button"
                            (click)="confirmDeleteId.set(item.id)"
                            class="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 cursor-pointer"
                          >
                            <lucide-icon [img]="Trash2Icon" class="w-3.5 h-3.5" />
                            <span>Archiver</span>
                          </button>
                        }
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          @if (totalPages() > 1) {
            <div class="px-5 py-3.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
              <span>Page {{ page() }} sur {{ totalPages() }} · {{ totalCount() }} résultats</span>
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
  private readonly fb = inject(FormBuilder);

  protected readonly PlusIcon = Plus;
  protected readonly SearchIcon = Search;
  protected readonly PackageIcon = Package;
  protected readonly PencilIcon = Pencil;
  protected readonly Trash2Icon = Trash2;
  protected readonly PowerIcon = Power;
  protected readonly AlertCircleIcon = AlertCircle;
  protected readonly XIcon = X;
  protected readonly ChevronLeftIcon = ChevronLeft;
  protected readonly ChevronRightIcon = ChevronRight;

  protected readonly items = signal<CatalogItem[]>([]);
  protected readonly totalCount = signal(0);
  protected readonly page = signal(1);
  protected readonly totalPages = signal(1);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly showForm = signal(false);
  protected readonly editingItemId = signal<string | null>(null);
  protected readonly confirmDeleteId = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);

  protected searchTerm = '';
  protected activeOnly = false;

  protected readonly itemForm = this.fb.nonNullable.group({
    code: [''],
    name: ['', [Validators.required, Validators.maxLength(200)]],
    description: [''],
    unit: ['unité', [Validators.required, Validators.maxLength(50)]],
    unitPrice: [0, [Validators.required, Validators.min(0)]],
    defaultVatRate: [19, [Validators.required, Validators.min(0), Validators.max(100)]],
    isActive: [true],
  });

  ngOnInit(): void {
    this.loadItems();
  }

  protected currency(): string {
    return this.authService.tenant()?.defaultCurrency ?? 'TND';
  }

  protected formatAmount(amount: number): string {
    return formatMoney(amount, this.currency());
  }

  protected onFilterChange(): void {
    this.page.set(1);
    this.loadItems();
  }

  protected goToPage(target: number): void {
    if (target < 1 || target > this.totalPages()) return;
    this.page.set(target);
    this.loadItems();
  }

  protected loadItems(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.catalogService.getAll(this.searchTerm, this.activeOnly, this.page(), 20).subscribe({
      next: (res) => {
        this.items.set(res.items);
        this.totalCount.set(res.totalCount);
        this.totalPages.set(Math.max(1, res.totalPages));
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(extractApiErrorMessage(err));
      },
    });
  }

  protected openCreateForm(): void {
    if (this.showForm() && !this.editingItemId()) {
      this.closeForm();
      return;
    }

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
    if (this.itemForm.invalid || this.saving()) return;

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
        this.loadItems();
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
        next: () => {
          this.loadItems();
        },
        error: (err) => this.errorMessage.set(extractApiErrorMessage(err)),
      });
  }

  protected onDeleteItem(item: CatalogItem): void {
    this.errorMessage.set(null);
    this.catalogService.delete(item.id).subscribe({
      next: () => {
        this.confirmDeleteId.set(null);
        this.notifications.notifyLocal('Article archivé', `${item.name} a été archivé.`);
        this.loadItems();
      },
      error: (err) => {
        this.confirmDeleteId.set(null);
        this.errorMessage.set(extractApiErrorMessage(err));
      },
    });
  }
}
