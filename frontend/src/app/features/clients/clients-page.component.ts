import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  LucideAngularModule,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-angular';
import { AuthService } from '../../core/auth/auth.service';
import { Client, extractApiErrorMessage } from '../../core/models/api.models';
import { ClientsService } from '../../core/services/clients.service';
import { NotificationsService } from '../../core/services/notifications.service';
import { SlideOverDrawerComponent } from '../../shared/components/slide-over-drawer.component';

const AVATAR_PALETTE = [
  'bg-indigo-50 text-indigo-700 ring-indigo-200/70',
  'bg-emerald-50 text-emerald-700 ring-emerald-200/70',
  'bg-sky-50 text-sky-700 ring-sky-200/70',
  'bg-amber-50 text-amber-700 ring-amber-200/70',
  'bg-violet-50 text-violet-700 ring-violet-200/70',
  'bg-rose-50 text-rose-700 ring-rose-200/70',
];

@Component({
  selector: 'app-clients-page',
  imports: [FormsModule, ReactiveFormsModule, LucideAngularModule, SlideOverDrawerComponent],
  template: `
    <div class="max-w-6xl mx-auto space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 class="font-display text-2xl font-bold tracking-tight text-slate-900">Portefeuille Clients</h1>
          <p class="mt-1 text-sm text-slate-500">
            Comptes isolés pour <strong class="text-slate-700">{{ authService.tenant()?.name }}</strong>
            · <span class="money font-medium">{{ totalCount() }}</span> client{{ totalCount() > 1 ? 's' : '' }}.
          </p>
        </div>

        <button
          type="button"
          (click)="openCreateForm()"
          class="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 active:scale-[0.98] transition-all cursor-pointer"
        >
          <lucide-icon [img]="PlusIcon" class="w-4 h-4" />
          <span>Nouveau client</span>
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
        [title]="editingClientId() ? 'Modifier le client' : 'Nouveau client'"
        subtitle="Renseignez les coordonnées de facturation et les conditions de paiement."
        size="lg"
        (closed)="closeForm()"
      >
        <form [formGroup]="clientForm" (ngSubmit)="onSaveClient()" class="space-y-5">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="sm:col-span-2">
              <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Raison sociale / Nom *
              </label>
              <input
                type="text"
                formControlName="companyName"
                placeholder="Ex. Tech Solutions SARL"
                class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
              />
            </div>

            <div>
              <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                E-mail de facturation *
              </label>
              <input
                type="email"
                formControlName="email"
                placeholder="facturation@client.tn"
                class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
              />
            </div>

            <div>
              <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Interlocuteur
              </label>
              <input
                type="text"
                formControlName="contactName"
                placeholder="Ex. Amine Trabelsi"
                class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
              />
            </div>

            <div>
              <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Téléphone
              </label>
              <input
                type="text"
                formControlName="phone"
                placeholder="+216 71 000 000"
                class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
              />
            </div>

            <div>
              <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Matricule fiscal / SIRET
              </label>
              <input
                type="text"
                formControlName="taxNumber"
                placeholder="Ex. 9876543/B/M/000"
                class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-mono focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
              />
            </div>

            <div class="sm:col-span-2">
              <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Adresse
              </label>
              <input
                type="text"
                formControlName="address"
                placeholder="Ex. 15 Rue du Lac"
                class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
              />
            </div>

            <div>
              <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">Ville</label>
              <input
                type="text"
                formControlName="city"
                placeholder="Tunis"
                class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
              />
            </div>

            <div>
              <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">Pays</label>
              <input
                type="text"
                formControlName="country"
                placeholder="Tunisie"
                class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
              />
            </div>

            <div class="sm:col-span-2">
              <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Délai de paiement spécifique (jours)
              </label>
              <input
                type="number"
                min="0"
                max="365"
                formControlName="defaultPaymentTermsDays"
                placeholder="Laisser vide pour utiliser le délai du Tenant"
                class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm money focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
              />
            </div>

            <div class="sm:col-span-2">
              <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Notes internes
              </label>
              <textarea
                rows="3"
                formControlName="notes"
                placeholder="Conditions particulières, préférences de relance..."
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
              [disabled]="clientForm.invalid || saving()"
              class="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 active:scale-[0.98] disabled:opacity-50 transition-all cursor-pointer"
            >
              {{ saving() ? 'Enregistrement...' : editingClientId() ? 'Mettre à jour' : 'Enregistrer le client' }}
            </button>
          </div>
        </form>
      </app-slide-over-drawer>

      <!-- Table Card -->
      <div class="card-fintech rounded-2xl overflow-hidden">
        <div class="p-4 border-b border-slate-100 flex flex-wrap items-center gap-3">
          <div class="relative flex-1 min-w-[220px] max-w-md">
            <div class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
              <lucide-icon [img]="SearchIcon" class="w-4 h-4" />
            </div>
            <input
              type="text"
              [(ngModel)]="searchTerm"
              (keyup.enter)="onSearch()"
              placeholder="Rechercher par nom, e-mail, ville ou matricule..."
              class="block w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-3 py-2 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
            />
          </div>
          <button
            type="button"
            (click)="onSearch()"
            class="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Rechercher
          </button>
          @if (searchTerm.trim()) {
            <button
              type="button"
              (click)="clearSearch()"
              class="rounded-xl px-3 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100 cursor-pointer"
            >
              Réinitialiser
            </button>
          }
        </div>

        @if (loading()) {
          <div class="p-6 space-y-3">
            @for (row of [1, 2, 3, 4]; track row) {
              <div class="flex items-center gap-4">
                <div class="h-10 w-10 rounded-xl skeleton-shimmer shrink-0"></div>
                <div class="flex-1 space-y-2">
                  <div class="h-3.5 w-48 rounded skeleton-shimmer"></div>
                  <div class="h-3 w-32 rounded skeleton-shimmer"></div>
                </div>
                <div class="h-3.5 w-28 rounded skeleton-shimmer hidden sm:block"></div>
              </div>
            }
          </div>
        } @else if (clients().length === 0) {
          <div class="p-14 text-center">
            <div class="mx-auto h-12 w-12 rounded-2xl bg-indigo-50 text-indigo-500 ring-1 ring-indigo-100 flex items-center justify-center">
              <lucide-icon [img]="UsersIcon" class="w-6 h-6" />
            </div>
            <h3 class="mt-3 text-sm font-bold text-slate-900">Aucun client trouvé</h3>
            <p class="mt-1 text-xs text-slate-500 max-w-xs mx-auto">
              Ajoutez votre premier client pour commencer à émettre des devis et factures.
            </p>
            <button
              type="button"
              (click)="openCreateForm()"
              class="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
            >
              <lucide-icon [img]="PlusIcon" class="w-4 h-4" />
              <span>Ajouter un client</span>
            </button>
          </div>
        } @else {
          <div class="overflow-x-auto">
            <table class="min-w-full divide-y divide-slate-200/80 text-sm">
              <thead class="bg-slate-50/80 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th class="px-5 py-3.5">Client</th>
                  <th class="px-5 py-3.5">Contact</th>
                  <th class="px-5 py-3.5">Localisation</th>
                  <th class="px-5 py-3.5">Fiscal &amp; Délai</th>
                  <th class="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 bg-white">
                @for (client of clients(); track client.id) {
                  <tr class="hover:bg-slate-50/80 transition-colors">
                    <td class="px-5 py-3.5">
                      <div class="flex items-center gap-3">
                        <div
                          class="h-9 w-9 rounded-xl ring-1 flex items-center justify-center text-xs font-bold shrink-0"
                          [class]="avatarClass(client.companyName)"
                        >
                          {{ clientInitials(client.companyName) }}
                        </div>
                        <div class="min-w-0">
                          <p class="font-semibold text-slate-900 truncate">{{ client.companyName }}</p>
                          @if (client.contactName) {
                            <p class="text-xs text-slate-500 truncate">{{ client.contactName }}</p>
                          }
                        </div>
                      </div>
                    </td>
                    <td class="px-5 py-3.5 space-y-1">
                      <div class="flex items-center gap-1.5 text-slate-700 text-xs">
                        <lucide-icon [img]="MailIcon" class="w-3.5 h-3.5 text-slate-400" />
                        <span>{{ client.email }}</span>
                      </div>
                      @if (client.phone) {
                        <div class="flex items-center gap-1.5 text-xs text-slate-500 money">
                          <lucide-icon [img]="PhoneIcon" class="w-3.5 h-3.5 text-slate-400" />
                          <span>{{ client.phone }}</span>
                        </div>
                      }
                    </td>
                    <td class="px-5 py-3.5 text-slate-600 text-xs">
                      @if (client.city || client.country) {
                        <div class="flex items-center gap-1">
                          <lucide-icon [img]="MapPinIcon" class="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>{{ formatLocation(client) }}</span>
                        </div>
                      } @else {
                        <span class="text-slate-400">—</span>
                      }
                    </td>
                    <td class="px-5 py-3.5">
                      <p class="text-slate-700 text-xs font-mono">{{ client.taxNumber || '—' }}</p>
                      @if (client.defaultPaymentTermsDays !== null) {
                        <p class="mt-0.5 text-[11px] text-slate-500 money">
                          Échéance : {{ client.defaultPaymentTermsDays }} j
                        </p>
                      }
                    </td>
                    <td class="px-5 py-3.5 text-right whitespace-nowrap space-x-1">
                      <button
                        type="button"
                        (click)="openEditForm(client)"
                        class="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-indigo-600 hover:bg-indigo-50 transition-colors cursor-pointer"
                      >
                        <lucide-icon [img]="PencilIcon" class="w-3.5 h-3.5" />
                        <span>Modifier</span>
                      </button>
                      @if (authService.isAdmin()) {
                        @if (confirmDeleteId() === client.id) {
                          <button
                            type="button"
                            (click)="onDeleteClient(client)"
                            class="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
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
                            (click)="confirmDeleteId.set(client.id)"
                            title="Archiver ce client"
                            class="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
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
export class ClientsPageComponent implements OnInit {
  protected readonly authService = inject(AuthService);
  private readonly clientsService = inject(ClientsService);
  private readonly notifications = inject(NotificationsService);
  private readonly fb = inject(FormBuilder);

  protected readonly PlusIcon = Plus;
  protected readonly SearchIcon = Search;
  protected readonly UsersIcon = Users;
  protected readonly MailIcon = Mail;
  protected readonly PhoneIcon = Phone;
  protected readonly MapPinIcon = MapPin;
  protected readonly PencilIcon = Pencil;
  protected readonly Trash2Icon = Trash2;
  protected readonly AlertCircleIcon = AlertCircle;
  protected readonly ChevronLeftIcon = ChevronLeft;
  protected readonly ChevronRightIcon = ChevronRight;

  protected readonly clients = signal<Client[]>([]);
  protected readonly totalCount = signal(0);
  protected readonly page = signal(1);
  protected readonly totalPages = signal(1);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly showForm = signal(false);
  protected readonly editingClientId = signal<string | null>(null);
  protected readonly confirmDeleteId = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);

  protected searchTerm = '';

  protected readonly clientForm = this.fb.nonNullable.group({
    companyName: ['', [Validators.required, Validators.maxLength(200)]],
    email: ['', [Validators.required, Validators.email]],
    contactName: [''],
    phone: [''],
    taxNumber: [''],
    address: [''],
    city: [''],
    country: [''],
    defaultPaymentTermsDays: [null as number | null],
    notes: [''],
  });

  ngOnInit(): void {
    this.loadClients();
  }

  protected onSearch(): void {
    this.page.set(1);
    this.loadClients();
  }

  protected formatLocation(client: Client): string {
    return [client.city, client.country].filter(Boolean).join(', ');
  }

  protected clientInitials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'CL';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }

  protected avatarClass(name: string): string {
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = (hash * 31 + name.charCodeAt(i)) | 0;
    }
    return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
  }

  protected clearSearch(): void {
    this.searchTerm = '';
    this.page.set(1);
    this.loadClients();
  }

  protected goToPage(target: number): void {
    if (target < 1 || target > this.totalPages()) return;
    this.page.set(target);
    this.loadClients();
  }

  protected loadClients(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.clientsService.getClients(this.searchTerm, this.page(), 15).subscribe({
      next: (res) => {
        this.clients.set(res.items);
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
    this.editingClientId.set(null);
    this.clientForm.reset({
      companyName: '',
      email: '',
      contactName: '',
      phone: '',
      taxNumber: '',
      address: '',
      city: '',
      country: '',
      defaultPaymentTermsDays: null,
      notes: '',
    });
    this.showForm.set(true);
  }

  protected openEditForm(client: Client): void {
    this.editingClientId.set(client.id);
    this.clientForm.reset({
      companyName: client.companyName,
      email: client.email,
      contactName: client.contactName ?? '',
      phone: client.phone ?? '',
      taxNumber: client.taxNumber ?? '',
      address: client.address ?? '',
      city: client.city ?? '',
      country: client.country ?? '',
      defaultPaymentTermsDays: client.defaultPaymentTermsDays,
      notes: client.notes ?? '',
    });
    this.showForm.set(true);
  }

  protected closeForm(): void {
    this.showForm.set(false);
    this.editingClientId.set(null);
    this.clientForm.reset();
  }

  protected onSaveClient(): void {
    if (this.clientForm.invalid || this.saving()) return;

    this.saving.set(true);
    this.errorMessage.set(null);

    const raw = this.clientForm.getRawValue();
    const termsValue =
      raw.defaultPaymentTermsDays === null ||
      (raw.defaultPaymentTermsDays as unknown) === ''
        ? null
        : Number(raw.defaultPaymentTermsDays);

    const payload = {
      companyName: raw.companyName.trim(),
      email: raw.email.trim(),
      contactName: raw.contactName.trim() || null,
      phone: raw.phone.trim() || null,
      taxNumber: raw.taxNumber.trim() || null,
      address: raw.address.trim() || null,
      city: raw.city.trim() || null,
      country: raw.country.trim() || null,
      defaultPaymentTermsDays: termsValue,
      notes: raw.notes.trim() || null,
    };

    const editingId = this.editingClientId();
    const request$ = editingId
      ? this.clientsService.updateClient(editingId, payload)
      : this.clientsService.createClient(payload);

    request$.subscribe({
      next: () => {
        this.saving.set(false);
        this.notifications.notifyLocal(
          editingId ? 'Client mis à jour' : 'Client ajouté',
          `${payload.companyName} a été enregistré avec succès.`,
        );
        this.closeForm();
        this.loadClients();
      },
      error: (err) => {
        this.saving.set(false);
        this.errorMessage.set(extractApiErrorMessage(err));
      },
    });
  }

  protected onDeleteClient(client: Client): void {
    this.errorMessage.set(null);
    this.clientsService.deleteClient(client.id).subscribe({
      next: () => {
        this.confirmDeleteId.set(null);
        this.notifications.notifyLocal(
          'Client archivé',
          `${client.companyName} a été archivé (soft delete).`,
        );
        this.loadClients();
      },
      error: (err) => {
        this.confirmDeleteId.set(null);
        this.errorMessage.set(extractApiErrorMessage(err));
      },
    });
  }
}
