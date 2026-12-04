import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  AlertCircle,
  LucideAngularModule,
  Mail,
  Phone,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-angular';
import { AuthService } from '../../core/auth/auth.service';
import { Client, extractApiErrorMessage } from '../../core/models/api.models';
import { ClientsService } from '../../core/services/clients.service';

@Component({
  selector: 'app-clients-page',
  imports: [FormsModule, ReactiveFormsModule, LucideAngularModule],
  template: `
    <div class="max-w-5xl mx-auto space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-slate-900">Portefeuille Clients</h1>
          <p class="mt-1 text-sm text-slate-600">
            Données isolées pour <strong>{{ authService.tenant()?.name }}</strong> ({{ totalCount() }} client{{ totalCount() > 1 ? 's' : '' }}).
          </p>
        </div>

        <button
          type="button"
          (click)="showCreateForm.set(!showCreateForm())"
          class="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors cursor-pointer"
        >
          <lucide-icon [img]="PlusIcon" class="w-4 h-4" />
          <span>{{ showCreateForm() ? 'Fermer le formulaire' : 'Nouveau client' }}</span>
        </button>
      </div>

      @if (errorMessage()) {
        <div class="flex items-start gap-2.5 rounded-xl bg-red-50 p-3.5 text-sm text-red-700 ring-1 ring-red-200">
          <lucide-icon [img]="AlertCircleIcon" class="w-4 h-4 mt-0.5 shrink-0" />
          <span>{{ errorMessage() }}</span>
        </div>
      }

      @if (showCreateForm()) {
        <form
          [formGroup]="createForm"
          (ngSubmit)="onCreateClient()"
          class="bg-white rounded-2xl p-6 shadow-sm ring-1 ring-slate-200/80 space-y-4"
        >
          <h2 class="text-base font-semibold text-slate-900">Ajouter un client</h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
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
            <div class="sm:col-span-2">
              <label class="block text-sm font-medium text-slate-700">Matricule fiscal</label>
              <input
                type="text"
                formControlName="taxNumber"
                placeholder="Ex. 9876543/B/M/000"
                class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          <div class="flex justify-end gap-3 pt-2">
            <button
              type="button"
              (click)="showCreateForm.set(false)"
              class="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              [disabled]="createForm.invalid || saving()"
              class="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              {{ saving() ? 'Enregistrement...' : 'Enregistrer le client' }}
            </button>
          </div>
        </form>
      }

      <div class="bg-white rounded-2xl shadow-sm ring-1 ring-slate-200/80 overflow-hidden">
        <div class="p-4 border-b border-slate-100 flex items-center gap-3">
          <div class="relative flex-1 max-w-sm">
            <div class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
              <lucide-icon [img]="SearchIcon" class="w-4 h-4" />
            </div>
            <input
              type="text"
              [(ngModel)]="searchTerm"
              (keyup.enter)="loadClients()"
              placeholder="Rechercher par nom, e-mail ou matricule..."
              class="block w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
          <button
            type="button"
            (click)="loadClients()"
            class="rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Rechercher
          </button>
        </div>

        @if (loading()) {
          <div class="p-10 text-center text-sm text-slate-500">Chargement des clients...</div>
        } @else if (clients().length === 0) {
          <div class="p-12 text-center">
            <div class="mx-auto h-12 w-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
              <lucide-icon [img]="UsersIcon" class="w-6 h-6" />
            </div>
            <h3 class="mt-3 text-sm font-semibold text-slate-900">Aucun client pour le moment</h3>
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
                  <th class="px-5 py-3.5">Matricule fiscal</th>
                  @if (authService.isAdmin()) {
                    <th class="px-5 py-3.5 text-right">Actions</th>
                  }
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
                    <td class="px-5 py-3.5 text-slate-600">
                      {{ client.taxNumber || '—' }}
                    </td>
                    @if (authService.isAdmin()) {
                      <td class="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          (click)="onDeleteClient(client)"
                          title="Archiver ce client"
                          class="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <lucide-icon [img]="Trash2Icon" class="w-3.5 h-3.5" />
                          <span>Archiver</span>
                        </button>
                      </td>
                    }
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </div>
    </div>
  `,
})
export class ClientsPageComponent implements OnInit {
  protected readonly authService = inject(AuthService);
  private readonly clientsService = inject(ClientsService);
  private readonly fb = inject(FormBuilder);

  protected readonly PlusIcon = Plus;
  protected readonly SearchIcon = Search;
  protected readonly UsersIcon = Users;
  protected readonly MailIcon = Mail;
  protected readonly PhoneIcon = Phone;
  protected readonly Trash2Icon = Trash2;
  protected readonly AlertCircleIcon = AlertCircle;

  protected readonly clients = signal<Client[]>([]);
  protected readonly totalCount = signal(0);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly showCreateForm = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected searchTerm = '';

  protected readonly createForm = this.fb.nonNullable.group({
    companyName: ['', [Validators.required, Validators.maxLength(200)]],
    email: ['', [Validators.required, Validators.email]],
    contactName: [''],
    phone: [''],
    taxNumber: [''],
  });

  ngOnInit(): void {
    this.loadClients();
  }

  protected loadClients(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.clientsService.getClients(this.searchTerm, 1, 50).subscribe({
      next: (res) => {
        this.clients.set(res.items);
        this.totalCount.set(res.totalCount);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(extractApiErrorMessage(err));
      },
    });
  }

  protected onCreateClient(): void {
    if (this.createForm.invalid || this.saving()) return;

    this.saving.set(true);
    this.errorMessage.set(null);

    const raw = this.createForm.getRawValue();
    this.clientsService
      .createClient({
        companyName: raw.companyName,
        email: raw.email,
        contactName: raw.contactName || null,
        phone: raw.phone || null,
        taxNumber: raw.taxNumber || null,
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.createForm.reset();
          this.showCreateForm.set(false);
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
      next: () => this.loadClients(),
      error: (err) => this.errorMessage.set(extractApiErrorMessage(err)),
    });
  }
}
