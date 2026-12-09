import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Check,
  LucideAngularModule,
  ShieldCheck,
  UserPlus,
} from 'lucide-angular';
import { AuthService } from '../../../core/auth/auth.service';
import { extractApiErrorMessage } from '../../../core/models/api.models';
import { getControlError, isControlInvalid } from '../../../core/utils/form-validation.utils';
import { FacturioLogoComponent } from '../../../shared/components/facturio-logo.component';
import { ThemeToggleComponent } from '../../../shared/components/theme-toggle.component';

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink, LucideAngularModule, FacturioLogoComponent, ThemeToggleComponent],
  template: `
    <div class="min-h-screen flex bg-[#f6f8fb] dark:bg-[#090d16] transition-colors">
      <!-- Left FinTech Brand Panel -->
      <div class="hidden lg:flex lg:w-[40%] relative overflow-hidden bg-[#0b1120] bg-ledger-grid text-white flex-col justify-between p-12">
        <div class="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-indigo-600/25 blur-3xl"></div>
        <div class="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-emerald-500/15 blur-3xl"></div>

        <div class="relative z-10">
          <app-facturio-logo size="lg" theme="dark" subtitle="Onboarding Multi-Tenant" />
        </div>

        <div class="relative z-10 space-y-6 animate-fade-up">
          <h2 class="font-display text-3xl font-bold tracking-tight leading-tight">
            Démarrez votre espace de facturation en 60 secondes.
          </h2>
          <p class="text-sm text-slate-300 leading-relaxed">
            Votre entreprise dispose immédiatement de sa propre cloison logique sécurisée, de ses séquences de numérotation (<span class="font-mono text-indigo-300">DEV</span>/<span class="font-mono text-indigo-300">FAC</span>) et de ses paramètres fiscaux.
          </p>

          <div class="space-y-3 pt-2">
            <div class="rounded-xl bg-white/[0.05] p-3.5 ring-1 ring-white/10 flex items-start gap-3">
              <div class="h-8 w-8 rounded-lg bg-indigo-500/20 text-indigo-300 flex items-center justify-center shrink-0">
                <lucide-icon [img]="Building2Icon" class="w-4 h-4" />
              </div>
              <div class="text-xs">
                <p class="font-semibold text-white">Devise &amp; TVA personnalisables</p>
                <p class="mt-0.5 text-slate-400">Support natif TND (3 décimales + timbre), EUR et USD.</p>
              </div>
            </div>

            <div class="rounded-xl bg-white/[0.05] p-3.5 ring-1 ring-white/10 flex items-start gap-3">
              <div class="h-8 w-8 rounded-lg bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
                <lucide-icon [img]="ShieldCheckIcon" class="w-4 h-4" />
              </div>
              <div class="text-xs">
                <p class="font-semibold text-white">Compte Administrateur instantané</p>
                <p class="mt-0.5 text-slate-400">Invitez ensuite vos collaborateurs Staff avec droits maîtrisés.</p>
              </div>
            </div>
          </div>
        </div>

        <p class="relative z-10 text-xs text-slate-500">
          Données isolées par TenantId · Chiffrement JWT &amp; Audit Trail
        </p>
      </div>

      <!-- Right Onboarding Form Panel -->
      <div class="relative flex-1 flex flex-col justify-center py-10 px-5 sm:px-10 lg:px-12 overflow-y-auto">
        <div class="absolute top-5 right-5">
          <app-theme-toggle />
        </div>

        <div class="w-full max-w-xl mx-auto animate-fade-up">
          <div class="lg:hidden mb-6 flex justify-center">
            <app-facturio-logo size="md" theme="light" />
          </div>

          <div class="mb-6">
            <h1 class="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Créer votre espace entreprise
            </h1>
            <p class="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Configurez votre Tenant et votre compte Administrateur principal.
            </p>
          </div>

          <div class="card-fintech rounded-2xl p-6 sm:p-8">
            @if (errorMessage()) {
              <div class="mb-5 flex items-start gap-2.5 rounded-xl bg-rose-50 p-3.5 text-sm text-rose-700 ring-1 ring-rose-200 animate-fade-up">
                <lucide-icon [img]="AlertCircleIcon" class="w-4 h-4 mt-0.5 shrink-0" />
                <span>{{ errorMessage() }}</span>
              </div>
            }

            <form [formGroup]="form" (ngSubmit)="onSubmit()" novalidate class="space-y-6">
              <!-- Company Section -->
              <div class="space-y-4">
                <div class="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <lucide-icon [img]="Building2Icon" class="w-4 h-4 text-indigo-600" />
                  <span>1. Entreprise (Tenant)</span>
                </div>

                <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div class="sm:col-span-2">
                    <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                      Nom de l'entreprise *
                    </label>
                    <input
                      type="text"
                      formControlName="companyName"
                      placeholder="Ex. Atlas Digital SARL"
                      [class.border-rose-400]="isInvalid(form.controls.companyName)"
                      class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
                    />
                    @if (controlError(form.controls.companyName); as err) {
                      <p class="mt-1 text-xs font-medium text-rose-600">{{ err }}</p>
                    }
                  </div>

                  <div>
                    <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                      Devise par défaut *
                    </label>
                    <select
                      formControlName="defaultCurrency"
                      class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
                    >
                      <option value="TND">TND — Dinar Tunisien</option>
                      <option value="EUR">EUR — Euro</option>
                      <option value="USD">USD — Dollar US</option>
                    </select>
                  </div>

                  <div>
                    <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                      TVA par défaut (%) *
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      formControlName="defaultVatRate"
                      [class.border-rose-400]="isInvalid(form.controls.defaultVatRate)"
                      class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 money focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
                    />
                    @if (controlError(form.controls.defaultVatRate); as err) {
                      <p class="mt-1 text-xs font-medium text-rose-600">{{ err }}</p>
                    }
                  </div>

                  <div class="sm:col-span-2">
                    <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                      Matricule fiscal / SIRET (optionnel)
                    </label>
                    <input
                      type="text"
                      formControlName="taxId"
                      placeholder="Ex. 1234567/A/M/000"
                      class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-mono text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
                    />
                  </div>
                </div>
              </div>

              <!-- Admin User Section -->
              <div class="pt-5 border-t border-slate-100 space-y-4">
                <div class="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <lucide-icon [img]="UserPlusIcon" class="w-4 h-4 text-indigo-600" />
                  <span>2. Compte Administrateur (TenantAdmin)</span>
                </div>

                <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">Prénom *</label>
                    <input
                      type="text"
                      formControlName="firstName"
                      [class.border-rose-400]="isInvalid(form.controls.firstName)"
                      class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
                    />
                    @if (controlError(form.controls.firstName); as err) {
                      <p class="mt-1 text-xs font-medium text-rose-600">{{ err }}</p>
                    }
                  </div>
                  <div>
                    <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">Nom *</label>
                    <input
                      type="text"
                      formControlName="lastName"
                      [class.border-rose-400]="isInvalid(form.controls.lastName)"
                      class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
                    />
                    @if (controlError(form.controls.lastName); as err) {
                      <p class="mt-1 text-xs font-medium text-rose-600">{{ err }}</p>
                    }
                  </div>
                  <div class="sm:col-span-2">
                    <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                      Adresse e-mail *
                    </label>
                    <input
                      type="email"
                      formControlName="email"
                      placeholder="admin@entreprise.tn"
                      [class.border-rose-400]="isInvalid(form.controls.email)"
                      class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
                    />
                    @if (controlError(form.controls.email); as err) {
                      <p class="mt-1 text-xs font-medium text-rose-600">{{ err }}</p>
                    }
                  </div>
                  <div class="sm:col-span-2">
                    <label class="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                      Mot de passe *
                    </label>
                    <input
                      type="password"
                      formControlName="password"
                      placeholder="Ex. Facturio2026"
                      [class.border-rose-400]="isInvalid(form.controls.password)"
                      class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
                    />
                    @if (controlError(form.controls.password, 'Le mot de passe doit respecter les 4 critères ci-dessous.'); as err) {
                      <p class="mt-1 text-xs font-medium text-rose-600">{{ err }}</p>
                    }
                    <div class="mt-2.5 flex flex-wrap gap-1.5 text-xs">
                      <span
                        [class]="hasMinLength() ? 'text-emerald-700 bg-emerald-50 ring-emerald-200' : 'text-slate-500 bg-slate-100 ring-slate-200'"
                        class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full ring-1 font-medium transition-colors"
                      >
                        @if (hasMinLength()) {
                          <lucide-icon [img]="CheckIcon" class="w-3 h-3" />
                        }
                        <span>8+ caractères</span>
                      </span>
                      <span
                        [class]="hasUppercase() ? 'text-emerald-700 bg-emerald-50 ring-emerald-200' : 'text-slate-500 bg-slate-100 ring-slate-200'"
                        class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full ring-1 font-medium transition-colors"
                      >
                        @if (hasUppercase()) {
                          <lucide-icon [img]="CheckIcon" class="w-3 h-3" />
                        }
                        <span>1 majuscule</span>
                      </span>
                      <span
                        [class]="hasLowercase() ? 'text-emerald-700 bg-emerald-50 ring-emerald-200' : 'text-slate-500 bg-slate-100 ring-slate-200'"
                        class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full ring-1 font-medium transition-colors"
                      >
                        @if (hasLowercase()) {
                          <lucide-icon [img]="CheckIcon" class="w-3 h-3" />
                        }
                        <span>1 minuscule</span>
                      </span>
                      <span
                        [class]="hasDigit() ? 'text-emerald-700 bg-emerald-50 ring-emerald-200' : 'text-slate-500 bg-slate-100 ring-slate-200'"
                        class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full ring-1 font-medium transition-colors"
                      >
                        @if (hasDigit()) {
                          <lucide-icon [img]="CheckIcon" class="w-3 h-3" />
                        }
                        <span>1 chiffre</span>
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                [disabled]="loading()"
                class="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer"
              >
                @if (loading()) {
                  <span>Création de l'espace...</span>
                } @else {
                  <span>Créer mon espace Facturio</span>
                  <lucide-icon [img]="ArrowRightIcon" class="w-4 h-4" />
                }
              </button>
            </form>
          </div>

          <p class="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
            Vous avez déjà un compte ?
            <a routerLink="/login" class="font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-500">
              Se connecter
            </a>
          </p>
        </div>
      </div>
    </div>
  `,
})
export class RegisterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly Building2Icon = Building2;
  protected readonly ShieldCheckIcon = ShieldCheck;
  protected readonly UserPlusIcon = UserPlus;
  protected readonly ArrowRightIcon = ArrowRight;
  protected readonly AlertCircleIcon = AlertCircle;
  protected readonly CheckIcon = Check;

  protected readonly loading = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly isInvalid = isControlInvalid;
  protected readonly controlError = getControlError;

  protected readonly form = this.fb.nonNullable.group({
    companyName: ['', [Validators.required, Validators.maxLength(150)]],
    defaultCurrency: ['TND', [Validators.required, Validators.minLength(3), Validators.maxLength(3)]],
    defaultVatRate: [19, [Validators.required, Validators.min(0), Validators.max(100)]],
    taxId: [''],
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
  });

  protected hasMinLength(): boolean {
    return (this.form.controls.password.value ?? '').length >= 8;
  }

  protected hasUppercase(): boolean {
    return /[A-Z]/.test(this.form.controls.password.value ?? '');
  }

  protected hasLowercase(): boolean {
    return /[a-z]/.test(this.form.controls.password.value ?? '');
  }

  protected hasDigit(): boolean {
    return /\d/.test(this.form.controls.password.value ?? '');
  }

  protected onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.loading()) return;

    this.loading.set(true);
    this.errorMessage.set(null);

    const raw = this.form.getRawValue();
    this.authService
      .registerTenant({
        companyName: raw.companyName,
        defaultCurrency: raw.defaultCurrency,
        defaultVatRate: Number(raw.defaultVatRate),
        taxId: raw.taxId || null,
        firstName: raw.firstName,
        lastName: raw.lastName,
        email: raw.email,
        password: raw.password,
      })
      .subscribe({
        next: () => {
          this.loading.set(false);
          void this.router.navigateByUrl('/app/dashboard');
        },
        error: (err) => {
          this.loading.set(false);
          this.errorMessage.set(extractApiErrorMessage(err));
        },
      });
  }
}
