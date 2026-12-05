import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  AlertCircle,
  Building2,
  ChevronLeft,
  ChevronRight,
  History,
  LucideAngularModule,
  Plus,
  Power,
  Save,
  ShieldCheck,
  Users,
} from 'lucide-angular';
import { AuthService } from '../../core/auth/auth.service';
import {
  AuditLogEntry,
  TeamUser,
  UserRole,
  extractApiErrorMessage,
} from '../../core/models/api.models';
import { NotificationsService } from '../../core/services/notifications.service';
import { SettingsService } from '../../core/services/settings.service';

type SettingsTab = 'company' | 'team' | 'audit';

@Component({
  selector: 'app-settings-page',
  imports: [ReactiveFormsModule, DatePipe, LucideAngularModule],
  template: `
    <div class="max-w-6xl mx-auto space-y-6">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900">Paramètres &amp; Administration</h1>
        <p class="mt-1 text-sm text-slate-600">
          Profil fiscal du Tenant, gestion de l'équipe et traçabilité d'audit.
        </p>
      </div>

      <!-- Tabs -->
      <div class="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          (click)="switchTab('company')"
          class="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors cursor-pointer"
          [class]="
            activeTab() === 'company'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
          "
        >
          <lucide-icon [img]="Building2Icon" class="w-4 h-4" />
          <span>Entreprise &amp; Fiscalité</span>
        </button>

        @if (authService.isAdmin()) {
          <button
            type="button"
            (click)="switchTab('team')"
            class="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors cursor-pointer"
            [class]="
              activeTab() === 'team'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
            "
          >
            <lucide-icon [img]="UsersIcon" class="w-4 h-4" />
            <span>Équipe &amp; Rôles</span>
          </button>

          <button
            type="button"
            (click)="switchTab('audit')"
            class="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors cursor-pointer"
            [class]="
              activeTab() === 'audit'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
            "
          >
            <lucide-icon [img]="HistoryIcon" class="w-4 h-4" />
            <span>Journal d'Audit</span>
          </button>
        }
      </div>

      @if (errorMessage()) {
        <div class="flex items-start gap-2.5 rounded-xl bg-red-50 p-4 text-sm text-red-700 ring-1 ring-red-200">
          <lucide-icon [img]="AlertCircleIcon" class="w-4 h-4 mt-0.5 shrink-0" />
          <span>{{ errorMessage() }}</span>
        </div>
      }

      <!-- Tab 1: Company Fiscal Profile -->
      @if (activeTab() === 'company') {
        @if (!authService.isAdmin()) {
          <div class="rounded-xl bg-amber-50 p-3.5 text-xs text-amber-800 ring-1 ring-amber-200">
            Consultation seule : seul un utilisateur <strong>TenantAdmin</strong> peut modifier le profil fiscal.
          </div>
        }

        <form
          [formGroup]="tenantForm"
          (ngSubmit)="onSaveTenant()"
          class="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200/80 space-y-6"
        >
          <div>
            <h2 class="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Identité &amp; Coordonnées (affichées sur les PDF &amp; le Portail Client)
            </h2>
            <div class="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label class="block text-sm font-medium text-slate-700">Nom commercial *</label>
                <input
                  type="text"
                  formControlName="name"
                  class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label class="block text-sm font-medium text-slate-700">Raison sociale</label>
                <input
                  type="text"
                  formControlName="legalName"
                  class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label class="block text-sm font-medium text-slate-700">Matricule fiscal / SIRET</label>
                <input
                  type="text"
                  formControlName="taxId"
                  class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-mono focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label class="block text-sm font-medium text-slate-700">E-mail de contact *</label>
                <input
                  type="email"
                  formControlName="email"
                  class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label class="block text-sm font-medium text-slate-700">Téléphone</label>
                <input
                  type="text"
                  formControlName="phone"
                  class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label class="block text-sm font-medium text-slate-700">Adresse</label>
                <input
                  type="text"
                  formControlName="address"
                  class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label class="block text-sm font-medium text-slate-700">Ville</label>
                <input
                  type="text"
                  formControlName="city"
                  class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label class="block text-sm font-medium text-slate-700">Pays</label>
                <input
                  type="text"
                  formControlName="country"
                  class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div class="pt-4 border-t border-slate-100">
            <h2 class="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Paramètres de facturation &amp; Numérotation
            </h2>
            <div class="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label class="block text-sm font-medium text-slate-700">Devise par défaut *</label>
                <select
                  formControlName="defaultCurrency"
                  class="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                >
                  <option value="TND">TND — Dinar Tunisien</option>
                  <option value="EUR">EUR — Euro</option>
                  <option value="USD">USD — Dollar US</option>
                </select>
              </div>
              <div>
                <label class="block text-sm font-medium text-slate-700">TVA par défaut (%) *</label>
                <input
                  type="number"
                  step="0.5"
                  formControlName="defaultVatRate"
                  class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label class="block text-sm font-medium text-slate-700">Timbre fiscal par défaut</label>
                <input
                  type="number"
                  step="0.001"
                  formControlName="stampDutyAmount"
                  class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label class="block text-sm font-medium text-slate-700">Préfixe Devis *</label>
                <input
                  type="text"
                  formControlName="quotePrefix"
                  class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-mono focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label class="block text-sm font-medium text-slate-700">Préfixe Factures *</label>
                <input
                  type="text"
                  formControlName="invoicePrefix"
                  class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-mono focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label class="block text-sm font-medium text-slate-700">Délai de paiement (jours) *</label>
                <input
                  type="number"
                  formControlName="defaultPaymentTermsDays"
                  class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div class="pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label class="block text-sm font-medium text-slate-700">Coordonnées bancaires (RIB / IBAN)</label>
              <textarea
                rows="3"
                formControlName="bankDetails"
                placeholder="Ex. BIAT — RIB : 08 123 0004567890123 45"
                class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              ></textarea>
            </div>
            <div>
              <label class="block text-sm font-medium text-slate-700">Mentions légales pied de page PDF</label>
              <textarea
                rows="3"
                formControlName="legalFooterNote"
                placeholder="Ex. SARL au capital de 50 000 TND · RNE B0123452020"
                class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              ></textarea>
            </div>
          </div>

          @if (authService.isAdmin()) {
            <div class="flex justify-end">
              <button
                type="submit"
                [disabled]="tenantForm.invalid || savingTenant()"
                class="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
              >
                <lucide-icon [img]="SaveIcon" class="w-4 h-4" />
                <span>{{ savingTenant() ? 'Enregistrement...' : 'Enregistrer le profil fiscal' }}</span>
              </button>
            </div>
          }
        </form>
      }

      <!-- Tab 2: Team Users -->
      @if (activeTab() === 'team' && authService.isAdmin()) {
        <div class="space-y-6">
          <div class="flex justify-end">
            <button
              type="button"
              (click)="showCreateUser.set(!showCreateUser())"
              class="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 cursor-pointer"
            >
              <lucide-icon [img]="PlusIcon" class="w-4 h-4" />
              <span>{{ showCreateUser() ? 'Fermer' : 'Ajouter un collaborateur' }}</span>
            </button>
          </div>

          @if (showCreateUser()) {
            <form
              [formGroup]="userForm"
              (ngSubmit)="onCreateUser()"
              class="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200/80 space-y-4"
            >
              <h2 class="text-base font-semibold text-slate-900">Nouveau compte utilisateur</h2>
              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label class="block text-sm font-medium text-slate-700">Prénom *</label>
                  <input
                    type="text"
                    formControlName="firstName"
                    class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label class="block text-sm font-medium text-slate-700">Nom *</label>
                  <input
                    type="text"
                    formControlName="lastName"
                    class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label class="block text-sm font-medium text-slate-700">Rôle *</label>
                  <select
                    formControlName="role"
                    class="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm"
                  >
                    <option value="Staff">Staff (Gestion quotidienne)</option>
                    <option value="TenantAdmin">TenantAdmin (Accès complet)</option>
                  </select>
                </div>
                <div>
                  <label class="block text-sm font-medium text-slate-700">E-mail *</label>
                  <input
                    type="email"
                    formControlName="email"
                    class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>
                <div class="sm:col-span-2">
                  <label class="block text-sm font-medium text-slate-700">
                    Mot de passe initial * (8+ car., majuscule, minuscule, chiffre)
                  </label>
                  <input
                    type="password"
                    formControlName="password"
                    placeholder="Ex. Facturio2026"
                    class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>
              </div>
              <div class="flex justify-end gap-2">
                <button
                  type="button"
                  (click)="showCreateUser.set(false)"
                  class="rounded-xl px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  [disabled]="userForm.invalid || savingUser()"
                  class="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                >
                  {{ savingUser() ? 'Création...' : 'Créer le compte' }}
                </button>
              </div>
            </form>
          }

          <div class="rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/80 overflow-hidden">
            <table class="min-w-full divide-y divide-slate-200 text-sm">
              <thead class="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th class="px-5 py-3.5">Utilisateur</th>
                  <th class="px-5 py-3.5">Rôle</th>
                  <th class="px-5 py-3.5">Statut</th>
                  <th class="px-5 py-3.5">Dernière connexion</th>
                  <th class="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 bg-white">
                @for (u of users(); track u.id) {
                  <tr>
                    <td class="px-5 py-3.5">
                      <p class="font-semibold text-slate-900">{{ u.fullName }}</p>
                      <p class="text-xs text-slate-500">{{ u.email }}</p>
                    </td>
                    <td class="px-5 py-3.5">
                      <span class="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200">
                        <lucide-icon [img]="ShieldCheckIcon" class="w-3 h-3" />
                        <span>{{ u.role }}</span>
                      </span>
                    </td>
                    <td class="px-5 py-3.5">
                      <span
                        class="inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset"
                        [class]="
                          u.isActive
                            ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                            : 'bg-slate-100 text-slate-500 ring-slate-200'
                        "
                      >
                        {{ u.isActive ? 'Actif' : 'Désactivé' }}
                      </span>
                    </td>
                    <td class="px-5 py-3.5 text-xs text-slate-500">
                      {{ u.lastLoginAt ? (u.lastLoginAt | date: 'dd/MM/yyyy HH:mm') : 'Jamais' }}
                    </td>
                    <td class="px-5 py-3.5 text-right">
                      @if (u.id !== authService.user()?.id) {
                        <button
                          type="button"
                          (click)="onToggleUserStatus(u)"
                          class="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          <lucide-icon [img]="PowerIcon" class="w-3.5 h-3.5" />
                          <span>{{ u.isActive ? 'Désactiver' : 'Réactiver' }}</span>
                        </button>
                      } @else {
                        <span class="text-xs text-slate-400">Vous</span>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      <!-- Tab 3: Audit Logs -->
      @if (activeTab() === 'audit' && authService.isAdmin()) {
        <div class="rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/80 overflow-hidden">
          @if (loadingAudit()) {
            <div class="p-10 text-center text-sm text-slate-500">Chargement du journal d'audit...</div>
          } @else {
            <div class="overflow-x-auto">
              <table class="min-w-full divide-y divide-slate-200 text-xs">
                <thead class="bg-slate-50 text-left font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th class="px-5 py-3.5">Date &amp; Heure</th>
                    <th class="px-5 py-3.5">Action</th>
                    <th class="px-5 py-3.5">Entité</th>
                    <th class="px-5 py-3.5">Détails</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 bg-white">
                  @for (log of auditLogs(); track log.id) {
                    <tr class="hover:bg-slate-50/70">
                      <td class="px-5 py-3 whitespace-nowrap text-slate-600">
                        {{ log.occurredAt | date: 'dd/MM/yyyy HH:mm:ss' }}
                      </td>
                      <td class="px-5 py-3 font-mono font-semibold text-indigo-700">{{ log.action }}</td>
                      <td class="px-5 py-3 text-slate-700">{{ log.entityName }}</td>
                      <td class="px-5 py-3 font-mono text-[11px] text-slate-500 max-w-md truncate">
                        {{ log.detailsJson || log.entityId || '—' }}
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>

            @if (auditTotalPages() > 1) {
              <div class="px-5 py-3.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                <span>Page {{ auditPage() }} sur {{ auditTotalPages() }} · {{ auditTotalCount() }} entrées</span>
                <div class="flex items-center gap-2">
                  <button
                    type="button"
                    [disabled]="auditPage() <= 1"
                    (click)="loadAuditLogs(auditPage() - 1)"
                    class="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                  >
                    <lucide-icon [img]="ChevronLeftIcon" class="w-3.5 h-3.5" />
                    <span>Précédent</span>
                  </button>
                  <button
                    type="button"
                    [disabled]="auditPage() >= auditTotalPages()"
                    (click)="loadAuditLogs(auditPage() + 1)"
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
      }
    </div>
  `,
})
export class SettingsPageComponent implements OnInit {
  protected readonly authService = inject(AuthService);
  private readonly settingsService = inject(SettingsService);
  private readonly notifications = inject(NotificationsService);
  private readonly fb = inject(FormBuilder);

  protected readonly Building2Icon = Building2;
  protected readonly UsersIcon = Users;
  protected readonly HistoryIcon = History;
  protected readonly SaveIcon = Save;
  protected readonly PlusIcon = Plus;
  protected readonly PowerIcon = Power;
  protected readonly ShieldCheckIcon = ShieldCheck;
  protected readonly AlertCircleIcon = AlertCircle;
  protected readonly ChevronLeftIcon = ChevronLeft;
  protected readonly ChevronRightIcon = ChevronRight;

  protected readonly activeTab = signal<SettingsTab>('company');
  protected readonly savingTenant = signal(false);
  protected readonly savingUser = signal(false);
  protected readonly showCreateUser = signal(false);
  protected readonly users = signal<TeamUser[]>([]);
  protected readonly auditLogs = signal<AuditLogEntry[]>([]);
  protected readonly auditPage = signal(1);
  protected readonly auditTotalPages = signal(1);
  protected readonly auditTotalCount = signal(0);
  protected readonly loadingAudit = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly tenantForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(150)]],
    legalName: [''],
    taxId: [''],
    email: ['', [Validators.required, Validators.email]],
    phone: [''],
    address: [''],
    city: [''],
    country: [''],
    defaultCurrency: ['TND', [Validators.required]],
    defaultVatRate: [19, [Validators.required, Validators.min(0), Validators.max(100)]],
    quotePrefix: ['DEV', [Validators.required, Validators.maxLength(10)]],
    invoicePrefix: ['FAC', [Validators.required, Validators.maxLength(10)]],
    defaultPaymentTermsDays: [30, [Validators.required, Validators.min(0), Validators.max(365)]],
    stampDutyAmount: [0, [Validators.required, Validators.min(0)]],
    bankDetails: [''],
    legalFooterNote: [''],
  });

  protected readonly userForm = this.fb.nonNullable.group({
    firstName: ['', [Validators.required, Validators.maxLength(100)]],
    lastName: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email]],
    password: [
      '',
      [
        Validators.required,
        Validators.minLength(8),
        Validators.pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/),
      ],
    ],
    role: ['Staff' as UserRole, [Validators.required]],
  });

  ngOnInit(): void {
    this.loadTenantProfile();
    if (!this.authService.isAdmin()) {
      this.tenantForm.disable();
    }
  }

  protected switchTab(tab: SettingsTab): void {
    this.activeTab.set(tab);
    this.errorMessage.set(null);
    if (tab === 'team') {
      this.loadUsers();
    } else if (tab === 'audit') {
      this.loadAuditLogs(1);
    }
  }

  private loadTenantProfile(): void {
    this.settingsService.getCurrentTenant().subscribe({
      next: (tenant) => {
        this.tenantForm.patchValue({
          name: tenant.name,
          legalName: tenant.legalName ?? '',
          taxId: tenant.taxId ?? '',
          email: tenant.email,
          phone: tenant.phone ?? '',
          address: tenant.address ?? '',
          city: tenant.city ?? '',
          country: tenant.country ?? '',
          defaultCurrency: tenant.defaultCurrency,
          defaultVatRate: tenant.defaultVatRate,
          quotePrefix: tenant.quotePrefix,
          invoicePrefix: tenant.invoicePrefix,
          defaultPaymentTermsDays: tenant.defaultPaymentTermsDays,
          stampDutyAmount: tenant.stampDutyAmount,
          bankDetails: tenant.bankDetails ?? '',
          legalFooterNote: tenant.legalFooterNote ?? '',
        });
      },
      error: (err) => this.errorMessage.set(extractApiErrorMessage(err)),
    });
  }

  protected onSaveTenant(): void {
    if (this.tenantForm.invalid || this.savingTenant() || !this.authService.isAdmin()) return;

    this.savingTenant.set(true);
    this.errorMessage.set(null);
    const raw = this.tenantForm.getRawValue();

    this.settingsService
      .updateCurrentTenant({
        name: raw.name.trim(),
        legalName: raw.legalName.trim() || null,
        taxId: raw.taxId.trim() || null,
        email: raw.email.trim(),
        phone: raw.phone.trim() || null,
        address: raw.address.trim() || null,
        city: raw.city.trim() || null,
        country: raw.country.trim() || null,
        defaultCurrency: raw.defaultCurrency,
        defaultVatRate: Number(raw.defaultVatRate),
        quotePrefix: raw.quotePrefix.trim(),
        invoicePrefix: raw.invoicePrefix.trim(),
        defaultPaymentTermsDays: Number(raw.defaultPaymentTermsDays),
        stampDutyAmount: Number(raw.stampDutyAmount),
        bankDetails: raw.bankDetails.trim() || null,
        legalFooterNote: raw.legalFooterNote.trim() || null,
      })
      .subscribe({
        next: () => {
          this.savingTenant.set(false);
          this.authService.loadMe().subscribe();
          this.notifications.notifyLocal(
            'Profil fiscal enregistré',
            'Vos paramètres entreprise ont été mis à jour.',
          );
        },
        error: (err) => {
          this.savingTenant.set(false);
          this.errorMessage.set(extractApiErrorMessage(err));
        },
      });
  }

  private loadUsers(): void {
    this.settingsService.getUsers().subscribe({
      next: (list) => this.users.set(list),
      error: (err) => this.errorMessage.set(extractApiErrorMessage(err)),
    });
  }

  protected onCreateUser(): void {
    if (this.userForm.invalid || this.savingUser()) return;
    this.savingUser.set(true);
    this.errorMessage.set(null);

    const raw = this.userForm.getRawValue();
    this.settingsService
      .createUser({
        firstName: raw.firstName.trim(),
        lastName: raw.lastName.trim(),
        email: raw.email.trim(),
        password: raw.password,
        role: raw.role,
      })
      .subscribe({
        next: (created) => {
          this.savingUser.set(false);
          this.userForm.reset({ firstName: '', lastName: '', email: '', password: '', role: 'Staff' });
          this.showCreateUser.set(false);
          this.notifications.notifyLocal(
            'Collaborateur ajouté',
            `${created.fullName} (${created.role}) peut maintenant se connecter.`,
          );
          this.loadUsers();
        },
        error: (err) => {
          this.savingUser.set(false);
          this.errorMessage.set(extractApiErrorMessage(err));
        },
      });
  }

  protected onToggleUserStatus(user: TeamUser): void {
    this.settingsService.setUserStatus(user.id, !user.isActive).subscribe({
      next: () => this.loadUsers(),
      error: (err) => this.errorMessage.set(extractApiErrorMessage(err)),
    });
  }

  protected loadAuditLogs(page: number): void {
    this.loadingAudit.set(true);
    this.auditPage.set(page);

    this.settingsService.getAuditLogs(page, 20).subscribe({
      next: (res) => {
        this.auditLogs.set(res.items);
        this.auditTotalCount.set(res.totalCount);
        this.auditTotalPages.set(Math.max(1, res.totalPages));
        this.loadingAudit.set(false);
      },
      error: (err) => {
        this.loadingAudit.set(false);
        this.errorMessage.set(extractApiErrorMessage(err));
      },
    });
  }
}
