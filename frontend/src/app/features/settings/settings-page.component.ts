import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  AlertCircle,
  Building2,
  ChevronLeft,
  ChevronRight,
  FileText,
  History,
  ImagePlus,
  Landmark,
  Loader2,
  LucideAngularModule,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
} from 'lucide-angular';
import { AuthService } from '../../core/auth/auth.service';
import {
  AuditLogEntry,
  TeamUser,
  UserRole,
  extractApiErrorMessage,
} from '../../core/models/api.models';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';
import { NotificationsService } from '../../core/services/notifications.service';
import { SettingsService } from '../../core/services/settings.service';
import { formatMoney } from '../../core/utils/format.utils';
import { getControlError, isControlInvalid } from '../../core/utils/form-validation.utils';
import { SlideOverDrawerComponent } from '../../shared/components/slide-over-drawer.component';

type SettingsTab = 'company' | 'team' | 'audit';

@Component({
  selector: 'app-settings-page',
  imports: [ReactiveFormsModule, DatePipe, LucideAngularModule, SlideOverDrawerComponent],
  template: `
    <div class="max-w-6xl mx-auto space-y-6">
      <div>
        <h1 class="font-display text-2xl font-bold tracking-tight text-slate-900">
          Paramètres &amp; Administration
        </h1>
        <p class="mt-1 text-sm text-slate-500">
          Profil fiscal du Tenant, gestion des collaborateurs RBAC et traçabilité d'audit.
        </p>
      </div>

      <!-- Segmented Pill Tabs -->
      <div class="inline-flex flex-wrap gap-1 rounded-2xl bg-slate-200/60 dark:bg-slate-800/90 p-1">
        <button
          type="button"
          (click)="switchTab('company')"
          class="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all cursor-pointer"
          [class]="
            activeTab() === 'company'
              ? 'bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
          "
        >
          <lucide-icon [img]="Building2Icon" class="w-4 h-4" />
          <span>Entreprise &amp; Fiscalité</span>
        </button>

        @if (authService.isAdmin()) {
          <button
            type="button"
            (click)="switchTab('team')"
            class="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all cursor-pointer"
            [class]="
              activeTab() === 'team'
                ? 'bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            "
          >
            <lucide-icon [img]="UsersIcon" class="w-4 h-4" />
            <span>Équipe &amp; Rôles</span>
          </button>

          <button
            type="button"
            (click)="switchTab('audit')"
            class="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all cursor-pointer"
            [class]="
              activeTab() === 'audit'
                ? 'bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            "
          >
            <lucide-icon [img]="HistoryIcon" class="w-4 h-4" />
            <span>Journal d'Audit</span>
          </button>
        }
      </div>

      @if (errorMessage()) {
        <div class="flex items-start gap-2.5 rounded-xl bg-rose-50 p-4 text-sm text-rose-700 ring-1 ring-rose-200">
          <lucide-icon [img]="AlertCircleIcon" class="w-4 h-4 mt-0.5 shrink-0" />
          <span>{{ errorMessage() }}</span>
        </div>
      }

      <!-- Tab 1: Company Fiscal Profile + Live PDF Header Preview -->
      @if (activeTab() === 'company') {
        @if (!authService.isAdmin()) {
          <div class="rounded-xl bg-amber-50 p-3.5 text-xs text-amber-800 ring-1 ring-amber-200">
            Consultation seule : seul un utilisateur <strong>TenantAdmin</strong> peut modifier le profil fiscal.
          </div>
        }

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div class="lg:col-span-8 space-y-6">
            <!-- Company Logo Upload Card -->
            <div class="card-fintech rounded-2xl p-6">
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 class="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Logo de l'entreprise
                  </h2>
                  <p class="mt-1 text-xs text-slate-500">
                    Affiché dans la barre de navigation, le Portail Client public et l'en-tête de vos devis &amp; factures PDF.
                  </p>
                </div>

                @if (authService.isAdmin() && tenantLogoUrl()) {
                  <button
                    type="button"
                    (click)="onDeleteLogo()"
                    [disabled]="deletingLogo() || uploadingLogo()"
                    class="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50/70 dark:bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/20 disabled:opacity-50 transition-colors cursor-pointer self-start sm:self-center"
                  >
                    <lucide-icon [img]="deletingLogo() ? Loader2Icon : Trash2Icon" [class]="deletingLogo() ? 'w-3.5 h-3.5 animate-spin' : 'w-3.5 h-3.5'" />
                    <span>Supprimer</span>
                  </button>
                }
              </div>

              @if (logoError()) {
                <div class="mt-3 flex items-start gap-2 rounded-xl bg-rose-50 p-3 text-xs text-rose-700 ring-1 ring-rose-200">
                  <lucide-icon [img]="AlertCircleIcon" class="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{{ logoError() }}</span>
                </div>
              }

              <div class="mt-4 flex flex-col sm:flex-row items-center gap-5">
                <!-- Preview Box -->
                <div class="h-24 w-36 rounded-2xl bg-white dark:bg-white/95 ring-1 ring-slate-200/90 dark:ring-slate-700 p-3 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs">
                  @if (tenantLogoUrl(); as logoUrl) {
                    <img
                      [src]="logoUrl"
                      alt="Logo de l'entreprise"
                      class="max-h-full max-w-full object-contain"
                    />
                  } @else {
                    <div class="flex flex-col items-center gap-1 text-slate-400">
                      <lucide-icon [img]="ImagePlusIcon" class="w-6 h-6" />
                      <span class="text-[10px] font-medium">Aucun logo</span>
                    </div>
                  }
                </div>

                @if (authService.isAdmin()) {
                  <label
                    (dragover)="onLogoDragOver($event)"
                    (dragleave)="isDraggingLogo.set(false)"
                    (drop)="onLogoDrop($event)"
                    class="flex-1 w-full rounded-2xl border-2 border-dashed px-4 py-5 text-center transition-all cursor-pointer"
                    [class]="
                      isDraggingLogo()
                        ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-500/15'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 hover:border-indigo-400 hover:bg-indigo-50/30 dark:hover:bg-slate-800/70'
                    "
                  >
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      (change)="onLogoFileSelected($event)"
                      [disabled]="uploadingLogo()"
                      class="sr-only"
                    />
                    <div class="flex flex-col items-center gap-1.5">
                      @if (uploadingLogo()) {
                        <lucide-icon [img]="Loader2Icon" class="w-5 h-5 text-indigo-500 animate-spin" />
                        <span class="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                          Téléversement en cours...
                        </span>
                      } @else {
                        <lucide-icon [img]="UploadIcon" class="w-5 h-5 text-indigo-500" />
                        <span class="text-xs font-semibold text-slate-700 dark:text-slate-200">
                          Cliquez pour importer ou glissez-déposez un logo
                        </span>
                        <span class="text-[11px] text-slate-500">
                          Formats acceptés : PNG, JPEG, WebP · Taille maximale 2 Mo
                        </span>
                      }
                    </div>
                  </label>
                } @else {
                  <p class="text-xs text-slate-500 flex-1">
                    Seul un administrateur (<strong>TenantAdmin</strong>) peut téléverser ou supprimer le logo de l'entreprise.
                  </p>
                }
              </div>
            </div>

            <form
              [formGroup]="tenantForm"
              (ngSubmit)="onSaveTenant()"
              novalidate
              class="card-fintech rounded-2xl p-6 space-y-6"
            >
            <div>
              <h2 class="text-xs font-bold uppercase tracking-wider text-slate-500">
                1. Identité &amp; Coordonnées
              </h2>
              <div class="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">Nom commercial *</label>
                  <input
                    type="text"
                    formControlName="name"
                    [class.border-rose-400]="isInvalid(tenantForm.controls.name)"
                    class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none"
                  />
                  @if (controlError(tenantForm.controls.name); as err) {
                    <p class="mt-1 text-xs font-medium text-rose-600">{{ err }}</p>
                  }
                </div>
                <div>
                  <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">Raison sociale</label>
                  <input
                    type="text"
                    formControlName="legalName"
                    class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">Matricule fiscal / SIRET</label>
                  <input
                    type="text"
                    formControlName="taxId"
                    class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2 text-sm font-mono focus:bg-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">E-mail de contact *</label>
                  <input
                    type="email"
                    formControlName="email"
                    [class.border-rose-400]="isInvalid(tenantForm.controls.email)"
                    class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none"
                  />
                  @if (controlError(tenantForm.controls.email); as err) {
                    <p class="mt-1 text-xs font-medium text-rose-600">{{ err }}</p>
                  }
                </div>
                <div>
                  <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">Téléphone</label>
                  <input
                    type="text"
                    formControlName="phone"
                    class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">Adresse</label>
                  <input
                    type="text"
                    formControlName="address"
                    class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">Ville</label>
                  <input
                    type="text"
                    formControlName="city"
                    class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">Pays</label>
                  <input
                    type="text"
                    formControlName="country"
                    class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div class="pt-4 border-t border-slate-100">
              <h2 class="text-xs font-bold uppercase tracking-wider text-slate-500">
                2. Paramètres de facturation &amp; Numérotation
              </h2>
              <div class="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">Devise *</label>
                  <select
                    formControlName="defaultCurrency"
                    class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="TND">TND</option>
                    <option value="EUR">EUR</option>
                    <option value="USD">USD</option>
                  </select>
                </div>
                <div>
                  <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">TVA défaut (%) *</label>
                  <input
                    type="number"
                    step="0.5"
                    formControlName="defaultVatRate"
                    [class.border-rose-400]="isInvalid(tenantForm.controls.defaultVatRate)"
                    class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2 text-sm money focus:bg-white focus:border-indigo-500 focus:outline-none"
                  />
                  @if (controlError(tenantForm.controls.defaultVatRate); as err) {
                    <p class="mt-1 text-xs font-medium text-rose-600">{{ err }}</p>
                  }
                </div>
                <div>
                  <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">Timbre fiscal</label>
                  <input
                    type="number"
                    step="0.001"
                    formControlName="stampDutyAmount"
                    [class.border-rose-400]="isInvalid(tenantForm.controls.stampDutyAmount)"
                    class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2 text-sm money focus:bg-white focus:border-indigo-500 focus:outline-none"
                  />
                  @if (controlError(tenantForm.controls.stampDutyAmount); as err) {
                    <p class="mt-1 text-xs font-medium text-rose-600">{{ err }}</p>
                  }
                </div>
                <div>
                  <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">Préfixe Devis *</label>
                  <input
                    type="text"
                    formControlName="quotePrefix"
                    [class.border-rose-400]="isInvalid(tenantForm.controls.quotePrefix)"
                    class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2 text-sm font-mono focus:bg-white focus:border-indigo-500 focus:outline-none"
                  />
                  @if (controlError(tenantForm.controls.quotePrefix); as err) {
                    <p class="mt-1 text-xs font-medium text-rose-600">{{ err }}</p>
                  }
                </div>
                <div>
                  <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">Préfixe Factures *</label>
                  <input
                    type="text"
                    formControlName="invoicePrefix"
                    [class.border-rose-400]="isInvalid(tenantForm.controls.invoicePrefix)"
                    class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2 text-sm font-mono focus:bg-white focus:border-indigo-500 focus:outline-none"
                  />
                  @if (controlError(tenantForm.controls.invoicePrefix); as err) {
                    <p class="mt-1 text-xs font-medium text-rose-600">{{ err }}</p>
                  }
                </div>
                <div>
                  <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">Échéance (j) *</label>
                  <input
                    type="number"
                    formControlName="defaultPaymentTermsDays"
                    [class.border-rose-400]="isInvalid(tenantForm.controls.defaultPaymentTermsDays)"
                    class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2 text-sm money focus:bg-white focus:border-indigo-500 focus:outline-none"
                  />
                  @if (controlError(tenantForm.controls.defaultPaymentTermsDays); as err) {
                    <p class="mt-1 text-xs font-medium text-rose-600">{{ err }}</p>
                  }
                </div>
              </div>
            </div>

            <div class="pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Coordonnées bancaires (RIB / IBAN)
                </label>
                <textarea
                  rows="3"
                  formControlName="bankDetails"
                  placeholder="Ex. BIAT — RIB : 08 123 0004567890123 45"
                  class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2 text-xs font-mono focus:bg-white focus:border-indigo-500 focus:outline-none"
                ></textarea>
              </div>
              <div>
                <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Mentions légales pied de page PDF
                </label>
                <textarea
                  rows="3"
                  formControlName="legalFooterNote"
                  placeholder="Ex. SARL au capital de 50 000 TND · RNE B0123452020"
                  class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2 text-xs focus:bg-white focus:border-indigo-500 focus:outline-none"
                ></textarea>
              </div>
            </div>

            @if (authService.isAdmin()) {
              <div class="flex justify-end pt-2">
                <button
                  type="submit"
                  [disabled]="savingTenant()"
                  class="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 active:scale-[0.98] disabled:opacity-50 transition-all cursor-pointer"
                >
                  <lucide-icon [img]="SaveIcon" class="w-4 h-4" />
                  <span>{{ savingTenant() ? 'Enregistrement...' : 'Enregistrer le profil fiscal' }}</span>
                </button>
              </div>
            }
          </form>
          </div>

          <!-- Live Document Header Preview Card -->
          <div class="lg:col-span-4 lg:sticky lg:top-24">
            <div class="card-fintech rounded-2xl overflow-hidden">
              <div class="bg-[#0b1120] px-5 py-4 text-white flex items-center justify-between">
                <span class="inline-flex items-center gap-1.5 text-xs font-bold">
                  <lucide-icon [img]="FileTextIcon" class="w-4 h-4 text-indigo-400" />
                  <span>Aperçu En-tête PDF</span>
                </span>
                <span class="font-mono text-[10px] text-indigo-300">TEMPS RÉEL</span>
              </div>
              <div class="p-5 space-y-4 text-xs">
                <div class="space-y-1">
                  @if (tenantLogoUrl(); as logoUrl) {
                    <div class="mb-2.5 inline-flex items-center rounded-xl bg-white dark:bg-white/95 p-2 ring-1 ring-slate-200/80">
                      <img
                        [src]="logoUrl"
                        alt="Aperçu logo PDF"
                        class="h-9 max-w-[140px] object-contain"
                      />
                    </div>
                  }
                  <p class="font-display text-base font-bold text-slate-900">
                    {{ tenantForm.controls.legalName.value || tenantForm.controls.name.value || 'Votre Entreprise' }}
                  </p>
                  @if (tenantForm.controls.taxId.value) {
                    <p class="font-mono text-[11px] text-slate-500">MF : {{ tenantForm.controls.taxId.value }}</p>
                  }
                  <p class="text-slate-600">
                    {{ tenantForm.controls.email.value }}
                    @if (tenantForm.controls.phone.value) {
                      · {{ tenantForm.controls.phone.value }}
                    }
                  </p>
                  @if (tenantForm.controls.city.value || tenantForm.controls.country.value) {
                    <p class="text-slate-500">
                      {{ formatAddress(tenantForm.controls.address.value, tenantForm.controls.city.value, tenantForm.controls.country.value) }}
                    </p>
                  }
                </div>

                <div class="pt-3 border-t border-slate-100 grid grid-cols-2 gap-2">
                  <div class="rounded-lg bg-slate-50 p-2.5 ring-1 ring-slate-200/70">
                    <p class="text-[10px] text-slate-400 uppercase font-semibold">Format Devis</p>
                    <p class="mt-0.5 font-mono font-bold text-indigo-700">
                      {{ (tenantForm.controls.quotePrefix.value || 'DEV').toUpperCase() }}-2026-0001
                    </p>
                  </div>
                  <div class="rounded-lg bg-slate-50 p-2.5 ring-1 ring-slate-200/70">
                    <p class="text-[10px] text-slate-400 uppercase font-semibold">Format Facture</p>
                    <p class="mt-0.5 font-mono font-bold text-indigo-700">
                      {{ (tenantForm.controls.invoicePrefix.value || 'FAC').toUpperCase() }}-2026-0001
                    </p>
                  </div>
                </div>

                <div class="flex items-center justify-between text-[11px] text-slate-600 money">
                  <span>TVA défaut : <strong>{{ tenantForm.controls.defaultVatRate.value }}%</strong></span>
                  <span>
                    Timbre : <strong>{{ formatStampPreview() }}</strong>
                  </span>
                </div>

                @if (tenantForm.controls.bankDetails.value) {
                  <div class="rounded-xl bg-indigo-50/60 p-3 ring-1 ring-indigo-100 space-y-1">
                    <div class="flex items-center gap-1.5 text-[11px] font-semibold text-indigo-700">
                      <lucide-icon [img]="LandmarkIcon" class="w-3.5 h-3.5" />
                      <span>RIB / IBAN affiché sur Portail</span>
                    </div>
                    <p class="font-mono text-[11px] text-slate-700 break-words">
                      {{ tenantForm.controls.bankDetails.value }}
                    </p>
                  </div>
                }
              </div>
            </div>
          </div>
        </div>
      }

      <!-- Tab 2: Team Users (with Slide-Over Drawer) -->
      @if (activeTab() === 'team' && authService.isAdmin()) {
        <div class="space-y-4">
          <div class="flex items-center justify-between">
            <p class="text-xs text-slate-500">
              Gérez les accès <strong class="text-slate-700">TenantAdmin</strong> et <strong class="text-slate-700">Staff</strong> de votre espace.
            </p>
            <button
              type="button"
              (click)="showCreateUser.set(true)"
              class="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 active:scale-[0.98] transition-all cursor-pointer"
            >
              <lucide-icon [img]="PlusIcon" class="w-4 h-4" />
              <span>Ajouter un collaborateur</span>
            </button>
          </div>

          <app-slide-over-drawer
            [open]="showCreateUser()"
            title="Nouveau collaborateur"
            subtitle="Créez un compte utilisateur rattaché à votre entreprise."
            (closed)="showCreateUser.set(false)"
          >
            <form [formGroup]="userForm" (ngSubmit)="onCreateUser()" novalidate class="space-y-4">
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">Prénom *</label>
                  <input
                    type="text"
                    formControlName="firstName"
                    [class.border-rose-400]="isInvalid(userForm.controls.firstName)"
                    class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none"
                  />
                  @if (controlError(userForm.controls.firstName); as err) {
                    <p class="mt-1 text-xs font-medium text-rose-600">{{ err }}</p>
                  }
                </div>
                <div>
                  <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">Nom *</label>
                  <input
                    type="text"
                    formControlName="lastName"
                    [class.border-rose-400]="isInvalid(userForm.controls.lastName)"
                    class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none"
                  />
                  @if (controlError(userForm.controls.lastName); as err) {
                    <p class="mt-1 text-xs font-medium text-rose-600">{{ err }}</p>
                  }
                </div>
              </div>

              <div>
                <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">Rôle *</label>
                <select
                  formControlName="role"
                  class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none"
                >
                  <option value="Staff">Staff — Gestion quotidienne (Clients, Devis, Factures)</option>
                  <option value="TenantAdmin">TenantAdmin — Accès complet &amp; Administration</option>
                </select>
              </div>

              <div>
                <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">E-mail *</label>
                <input
                  type="email"
                  formControlName="email"
                  placeholder="collaborateur@entreprise.tn"
                  [class.border-rose-400]="isInvalid(userForm.controls.email)"
                  class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none"
                />
                @if (controlError(userForm.controls.email); as err) {
                  <p class="mt-1 text-xs font-medium text-rose-600">{{ err }}</p>
                }
              </div>

              <div>
                <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Mot de passe initial *
                </label>
                <input
                  type="password"
                  formControlName="password"
                  placeholder="8+ car., majuscule, minuscule, chiffre"
                  [class.border-rose-400]="isInvalid(userForm.controls.password)"
                  class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm focus:bg-white focus:border-indigo-500 focus:outline-none"
                />
                @if (controlError(userForm.controls.password, 'Requis : 8+ car., 1 majuscule, 1 minuscule, 1 chiffre.'); as err) {
                  <p class="mt-1 text-xs font-medium text-rose-600">{{ err }}</p>
                }
              </div>

              <div class="flex justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  (click)="showCreateUser.set(false)"
                  class="rounded-xl px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  [disabled]="savingUser()"
                  class="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                >
                  {{ savingUser() ? 'Création...' : 'Créer le compte' }}
                </button>
              </div>
            </form>
          </app-slide-over-drawer>

          <div class="card-fintech rounded-2xl overflow-hidden">
            <div class="overflow-x-auto">
              <table class="min-w-full divide-y divide-slate-200/80 text-sm">
                <thead class="bg-slate-50/80 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th class="px-5 py-3.5">Collaborateur</th>
                    <th class="px-5 py-3.5">Rôle</th>
                    <th class="px-5 py-3.5">Dernière connexion</th>
                    <th class="px-5 py-3.5 text-right">Accès actif</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 bg-white">
                  @for (u of users(); track u.id) {
                    <tr class="hover:bg-slate-50/80 transition-colors">
                      <td class="px-5 py-3.5">
                        <div class="flex items-center gap-3">
                          <div class="h-9 w-9 rounded-xl bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200/70 flex items-center justify-center text-xs font-bold shrink-0">
                            {{ initials(u.firstName, u.lastName) }}
                          </div>
                          <div>
                            <p class="font-semibold text-slate-900">{{ u.fullName }}</p>
                            <p class="text-xs text-slate-500">{{ u.email }}</p>
                          </div>
                        </div>
                      </td>
                      <td class="px-5 py-3.5">
                        <span
                          class="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset"
                          [class]="
                            u.role === 'TenantAdmin'
                              ? 'bg-indigo-50 text-indigo-700 ring-indigo-200'
                              : 'bg-slate-100 text-slate-700 ring-slate-200'
                          "
                        >
                          <lucide-icon [img]="ShieldCheckIcon" class="w-3 h-3" />
                          <span>{{ u.role }}</span>
                        </span>
                      </td>
                      <td class="px-5 py-3.5 text-xs text-slate-500 money">
                        {{ u.lastLoginAt ? (u.lastLoginAt | date: 'dd/MM/yyyy HH:mm') : 'Jamais connecté' }}
                      </td>
                      <td class="px-5 py-3.5 text-right">
                        @if (u.id !== authService.user()?.id) {
                          <button
                            type="button"
                            role="switch"
                            [attr.aria-checked]="u.isActive"
                            (click)="onToggleUserStatus(u)"
                            class="relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors duration-200 cursor-pointer"
                            [class]="u.isActive ? 'bg-emerald-500' : 'bg-slate-300'"
                          >
                            <span
                              class="pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition duration-200 mt-0.5"
                              [class]="u.isActive ? 'translate-x-4.5' : 'translate-x-0.5'"
                            ></span>
                          </button>
                        } @else {
                          <span class="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-500">
                            Vous
                          </span>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        </div>
      }

      <!-- Tab 3: Visual Audit Timeline -->
      @if (activeTab() === 'audit' && authService.isAdmin()) {
        <div class="card-fintech rounded-2xl overflow-hidden">
          @if (loadingAudit()) {
            <div class="p-6 space-y-4">
              @for (item of [1, 2, 3, 4]; track item) {
                <div class="h-12 w-full rounded-xl skeleton-shimmer"></div>
              }
            </div>
          } @else if (auditLogs().length === 0) {
            <div class="p-12 text-center text-sm text-slate-500">Aucune entrée dans le journal d'audit.</div>
          } @else {
            <div class="p-6">
              <ol class="relative border-l border-slate-200 dark:border-slate-700 ml-2.5 space-y-5">
                @for (log of auditLogs(); track log.id) {
                  <li class="ml-6">
                    <span
                      class="absolute -left-2 flex h-4 w-4 items-center justify-center rounded-full ring-4 ring-white dark:ring-[#111827]"
                      [class]="auditDotClass(log.action)"
                    ></span>
                    <div class="rounded-xl bg-slate-50/70 p-3.5 ring-1 ring-slate-200/70 hover:bg-slate-50 transition-colors">
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <div class="flex flex-wrap items-center gap-2">
                          <span class="font-mono text-xs font-bold text-slate-900">{{ log.action }}</span>
                          <span class="rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200">
                            {{ log.entityName }}
                          </span>
                        </div>
                        <time class="text-[11px] text-slate-400 money">
                          {{ log.occurredAt | date: 'dd/MM/yyyy · HH:mm:ss' }}
                        </time>
                      </div>

                      @if (parseDetails(log.detailsJson).length > 0) {
                        <div class="mt-2 flex flex-wrap gap-1.5">
                          @for (entry of parseDetails(log.detailsJson); track entry.key) {
                            <span class="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[11px] text-slate-600 ring-1 ring-slate-200/80">
                              <span class="text-slate-400">{{ entry.key }} :</span>
                              <span class="font-mono font-medium text-slate-800">{{ entry.value }}</span>
                            </span>
                          }
                        </div>
                      }
                    </div>
                  </li>
                }
              </ol>
            </div>

            @if (auditTotalPages() > 1) {
              <div class="px-6 py-3.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                <span class="money">Page {{ auditPage() }} sur {{ auditTotalPages() }} · {{ auditTotalCount() }} entrées</span>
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
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly fb = inject(FormBuilder);

  protected readonly Building2Icon = Building2;
  protected readonly UsersIcon = Users;
  protected readonly HistoryIcon = History;
  protected readonly FileTextIcon = FileText;
  protected readonly LandmarkIcon = Landmark;
  protected readonly SaveIcon = Save;
  protected readonly PlusIcon = Plus;
  protected readonly ShieldCheckIcon = ShieldCheck;
  protected readonly AlertCircleIcon = AlertCircle;
  protected readonly ChevronLeftIcon = ChevronLeft;
  protected readonly ChevronRightIcon = ChevronRight;
  protected readonly ImagePlusIcon = ImagePlus;
  protected readonly UploadIcon = Upload;
  protected readonly Trash2Icon = Trash2;
  protected readonly Loader2Icon = Loader2;

  protected readonly activeTab = signal<SettingsTab>('company');
  protected readonly savingTenant = signal(false);
  protected readonly tenantLogoUrl = signal<string | null>(null);
  protected readonly uploadingLogo = signal(false);
  protected readonly deletingLogo = signal(false);
  protected readonly isDraggingLogo = signal(false);
  protected readonly logoError = signal<string | null>(null);
  protected readonly savingUser = signal(false);
  protected readonly showCreateUser = signal(false);
  protected readonly users = signal<TeamUser[]>([]);
  protected readonly auditLogs = signal<AuditLogEntry[]>([]);
  protected readonly auditPage = signal(1);
  protected readonly auditTotalPages = signal(1);
  protected readonly auditTotalCount = signal(0);
  protected readonly loadingAudit = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly isInvalid = isControlInvalid;
  protected readonly controlError = getControlError;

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

  protected formatAddress(address: string, city: string, country: string): string {
    return [address, city, country].filter(Boolean).join(', ');
  }

  protected formatStampPreview(): string {
    return formatMoney(
      Number(this.tenantForm.controls.stampDutyAmount.value) || 0,
      this.tenantForm.controls.defaultCurrency.value || 'TND',
    );
  }

  protected initials(firstName: string, lastName: string): string {
    return `${firstName?.[0] ?? ''}${lastName?.[0] ?? ''}`.toUpperCase() || 'U';
  }

  protected auditDotClass(action: string): string {
    const lower = action.toLowerCase();
    if (lower.includes('paid') || lower.includes('payment') || lower.includes('accept')) {
      return 'bg-emerald-500';
    }
    if (lower.includes('cancel') || lower.includes('reject') || lower.includes('delete')) {
      return 'bg-rose-500';
    }
    if (lower.includes('reminder')) {
      return 'bg-violet-500';
    }
    return 'bg-indigo-500';
  }

  protected parseDetails(detailsJson: string | null): { key: string; value: string }[] {
    if (!detailsJson) return [];
    try {
      const parsed = JSON.parse(detailsJson) as Record<string, unknown>;
      return Object.entries(parsed)
        .filter(([, v]) => v !== null && v !== undefined && v !== '')
        .slice(0, 6)
        .map(([key, value]) => ({
          key,
          value: typeof value === 'object' ? JSON.stringify(value) : String(value),
        }));
    } catch {
      return [{ key: 'détails', value: detailsJson }];
    }
  }

  private loadTenantProfile(): void {
    this.settingsService.getCurrentTenant().subscribe({
      next: (tenant) => {
        this.tenantLogoUrl.set(tenant.logoUrl);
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

  protected onLogoDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    if (this.authService.isAdmin() && !this.uploadingLogo()) {
      this.isDraggingLogo.set(true);
    }
  }

  protected onLogoDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDraggingLogo.set(false);
    if (!this.authService.isAdmin() || this.uploadingLogo()) return;

    const file = event.dataTransfer?.files?.[0];
    if (file) {
      this.uploadLogoFile(file);
    }
  }

  protected onLogoFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (file) {
      this.uploadLogoFile(file);
    }
  }

  private uploadLogoFile(file: File): void {
    this.logoError.set(null);

    const allowedTypes = ['image/png', 'image/jpeg', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      this.logoError.set('Format non supporté. Sélectionnez une image PNG, JPEG ou WebP.');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      this.logoError.set('Le fichier dépasse la limite autorisée de 2 Mo.');
      return;
    }

    this.uploadingLogo.set(true);
    this.settingsService.uploadLogo(file).subscribe({
      next: (tenant) => {
        this.uploadingLogo.set(false);
        this.tenantLogoUrl.set(tenant.logoUrl);
        this.authService.loadMe().subscribe();
        this.notifications.notifyLocal(
          'Logo entreprise mis à jour',
          'Votre logo apparaît désormais dans la barre latérale, le Portail Client et les PDF.',
        );
      },
      error: (err) => {
        this.uploadingLogo.set(false);
        this.logoError.set(extractApiErrorMessage(err));
      },
    });
  }

  protected async onDeleteLogo(): Promise<void> {
    if (!this.authService.isAdmin() || !this.tenantLogoUrl() || this.deletingLogo()) return;

    const confirmed = await this.confirmDialog.confirm({
      title: 'Supprimer le logo de l’entreprise ?',
      message:
        'Le logo sera retiré de la barre de navigation, du Portail Client et des prochains devis & factures PDF.',
      confirmLabel: 'Supprimer le logo',
      cancelLabel: 'Annuler',
      variant: 'danger',
    });
    if (!confirmed) return;

    this.deletingLogo.set(true);
    this.logoError.set(null);
    this.settingsService.deleteLogo().subscribe({
      next: (tenant) => {
        this.deletingLogo.set(false);
        this.tenantLogoUrl.set(tenant.logoUrl);
        this.authService.loadMe().subscribe();
        this.notifications.notifyLocal(
          'Logo supprimé',
          'Le logo de l’entreprise a été retiré avec succès.',
        );
      },
      error: (err) => {
        this.deletingLogo.set(false);
        this.logoError.set(extractApiErrorMessage(err));
      },
    });
  }

  protected onSaveTenant(): void {
    if (this.tenantForm.invalid) {
      this.tenantForm.markAllAsTouched();
      return;
    }
    if (this.savingTenant() || !this.authService.isAdmin()) return;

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
    if (this.userForm.invalid) {
      this.userForm.markAllAsTouched();
      return;
    }
    if (this.savingUser()) return;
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
