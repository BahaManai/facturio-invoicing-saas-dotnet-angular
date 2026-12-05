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
  X,
} from 'lucide-angular';
import { AuthService } from '../../core/auth/auth.service';
import { Client, extractApiErrorMessage } from '../../core/models/api.models';
import { ClientsService } from '../../core/services/clients.service';
import { NotificationsService } from '../../core/services/notifications.service';

@Component({
  selector: 'app-clients-page',
  imports: [FormsModule, ReactiveFormsModule, LucideAngularModule],
  template: `
    <div class="max-w-6xl mx-auto space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-slate-900">Portefeuille Clients</h1>
          <p class="mt-1 text-sm text-slate-600">
            Données isolées pour <strong>{{ authService.tenant()?.name }}</strong>
            ({{ totalCount() }} client{{ totalCount() > 1 ? 's' : '' }}).
          </p>
        </div>

        <button
          type="button"
          (click)="openCreateForm()"
          class="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors cursor-pointer"
        >
          <lucide-icon [img]="showForm() && !editingClientId() ? XIcon : PlusIcon" class="w-4 h-4" />
          <span>{{ showForm() && !editingClientId() ? 'Fermer le formulaire' : 'Nouveau client' }}</span>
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
          [formGroup]="clientForm"
          (ngSubmit)="onSaveClient()"
          class="bg-white rounded-2xl p-6 shadow-sm ring-1 ring-slate-200/80 space-y-4"
        >
          <div class="flex items-center justify-between">
            <h2 class="text-base font-semibold text-slate-900">
              {{ editingClientId() ? 'Modifier le client' : 'Ajouter un client' }}
            </h2>
            <button
              type="button"
              (click)="closeForm()"
              class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
            >
              <lucide-icon [img]="XIcon" class="w-4 h-4" />
            </button>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div class="sm:col-span-2 lg:col-span-1">
              <label class="block text-sm font-medium text-slate-700">Raison sociale / Nom *</label>
              <input
                type="text"
                formControlName="companyName"
                placeholder="Ex. Tech Solutions SARL"
                class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label class="block text-sm font-medium text-slate-700">E-mail de facturation *</label>
              <input
                type="email"
                formControlName="email"
                placeholder="facturation@client.tn"
                class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label class="block text-sm font-medium text-slate-700">Interlocuteur</label>
              <input
                type="text"
                formControlName="contactName"
                placeholder="Ex. Amine Trabelsi"
                class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label class="block text-sm font-medium text-slate-700">Téléphone</label>
              <input
                type="text"
                formControlName="phone"
                placeholder="+216 71 000 000"
                class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label class="block text-sm font-medium text-slate-700">Matricule fiscal / SIRET</label>
              <input
                type="text"
                formControlName="taxNumber"
                placeholder="Ex. 9876543/B/M/000"
                class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label class="block text-sm font-medium text-slate-700">Délai de paiement (jours)</label>
              <input
                type="number"
                min="0"
                max="365"
                formControlName="defaultPaymentTermsDays"
                placeholder="Par défaut (Tenant)"
                class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div class="sm:col-span-2 lg:col-span-1">
              <label class="block text-sm font-medium text-slate-700">Adresse</label>
              <input
                type="text"
                formControlName="address"
                placeholder="Ex. 15 Rue du Lac"
                class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label class="block text-sm font-medium text-slate-700">Ville</label>
              <input
                type="text"
                formControlName="city"
                placeholder="Tunis"
                class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label class="block text-sm font-medium text-slate-700">Pays</label>
              <input
                type="text"
                formControlName="country"
                placeholder="Tunisie"
                class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div class="sm:col-span-2 lg:col-span-3">
              <label class="block text-sm font-medium text-slate-700">Notes internes</label>
              <textarea
                rows="2"
                formControlName="notes"
                placeholder="Conditions particulières, préférences de relance..."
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
              [disabled]="clientForm.invalid || saving()"
              class="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              {{ saving() ? 'Enregistrement...' : editingClientId() ? 'Mettre à jour' : 'Enregistrer le client' }}
            </button>
          </div>
        </form>
      }

      <div class="bg-white rounded-2xl shadow-sm ring-1 ring-slate-200/80 overflow-hidden">
        <div class="p-4 border-b border-slate-100 flex flex-wrap items-center gap-3">
          <div class="relative flex-1 min-w-[220px] max-w-md">
            <div class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
              <lucide-icon [img]="SearchIcon" class="w-4 h-4" />
            </div>
            <input
              type="text"
              [(ngModel)]="searchTerm"
              (keyup.enter)="onSearch()"
              placeholder="Rechercher par nom, e-mail, ville ou matricule..."
              class="block w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
          <button
            type="button"
            (click)="onSearch()"
            class="rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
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
          <div class="p-10 text-center text-sm text-slate-500">Chargement des clients...</div>
        } @else if (clients().length === 0) {
          <div class="p-12 text-center">
            <div class="mx-auto h-12 w-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
              <lucide-icon [img]="UsersIcon" class="w-6 h-6" />
            </div>
            <h3 class="mt-3 text-sm font-semibold text-slate-900">Aucun client trouvé</h3>
            <p class="mt-1 text-sm text-slate-500">
              Ajoutez votre premier client pour commencer à émettre des devis et factures.
            </p>
          </div>
        } @else {
          <div class="overflow-x-auto">
            <table class="min-w-full divide-y divide-slate-200 text-sm">
              <thead class="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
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
                  <tr class="hover:bg-slate-50/70">
                    <td class="px-5 py-3.5">
                      <p class="font-semibold text-slate-900">{{ client.companyName }}</p>
                      @if (client.contactName) {
                        <p class="text-xs text-slate-500">{{ client.contactName }}</p>
                      }
                    </td>
                    <td class="px-5 py-3.5 space-y-1">
                      <div class="flex items-center gap-1.5 text-slate-700">
                        <lucide-icon [img]="MailIcon" class="w-3.5 h-3.5 text-slate-400" />
                        <span>{{ client.email }}</span>
                      </div>
                      @if (client.phone) {
                        <div class="flex items-center gap-1.5 text-xs text-slate-500">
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
                        <p class="mt-0.5 text-[11px] text-slate-500">
                          Échéance : {{ client.defaultPaymentTermsDays }} j
                        </p>
                      }
                    </td>
                    <td class="px-5 py-3.5 text-right whitespace-nowrap space-x-1">
                      <button
                        type="button"
                        (click)="openEditForm(client)"
                        class="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-indigo-600 hover:bg-indigo-50 transition-colors cursor-pointer"
                      >
                        <lucide-icon [img]="PencilIcon" class="w-3.5 h-3.5" />
                        <span>Modifier</span>
                      </button>
                      @if (authService.isAdmin()) {
                        @if (confirmDeleteId() === client.id) {
                          <button
                            type="button"
                            (click)="onDeleteClient(client)"
                            class="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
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
                            class="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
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
  protected readonly XIcon = X;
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
    if (this.showForm() && !this.editingClientId()) {
      this.closeForm();
      return;
    }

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
