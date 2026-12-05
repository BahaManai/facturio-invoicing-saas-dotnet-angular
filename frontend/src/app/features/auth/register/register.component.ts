import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  FileText,
  LucideAngularModule,
} from 'lucide-angular';
import { AuthService } from '../../../core/auth/auth.service';
import { extractApiErrorMessage } from '../../../core/models/api.models';

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink, LucideAngularModule],
  template: `
    <div class="min-h-screen bg-slate-50 flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div class="sm:mx-auto sm:w-full sm:max-w-xl">
        <div class="flex items-center justify-center gap-2.5">
          <div class="h-10 w-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
            <lucide-icon [img]="FileTextIcon" class="w-5 h-5" />
          </div>
          <span class="text-2xl font-bold tracking-tight text-slate-900">Facturio</span>
        </div>
        <h1 class="mt-5 text-center text-2xl font-semibold tracking-tight text-slate-900">
          Créer votre espace entreprise
        </h1>
        <p class="mt-1.5 text-center text-sm text-slate-600">
          Espace Multi-Tenant dédié et isolé pour vos clients, devis, factures et relances.
        </p>
      </div>

      <div class="mt-7 sm:mx-auto sm:w-full sm:max-w-xl">
        <div class="bg-white py-8 px-6 shadow-sm ring-1 ring-slate-200/80 rounded-2xl sm:px-10">
          @if (errorMessage()) {
            <div class="mb-5 flex items-start gap-2.5 rounded-xl bg-red-50 p-3.5 text-sm text-red-700 ring-1 ring-red-200">
              <lucide-icon [img]="AlertCircleIcon" class="w-4 h-4 mt-0.5 shrink-0" />
              <span>{{ errorMessage() }}</span>
            </div>
          }

          <form [formGroup]="form" (ngSubmit)="onSubmit()" class="space-y-5">
            <div class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <lucide-icon [img]="Building2Icon" class="w-4 h-4 text-indigo-600" />
              <span>Informations de l'entreprise (Tenant)</span>
            </div>

            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div class="sm:col-span-2">
                <label class="block text-sm font-medium text-slate-700">Nom de l'entreprise *</label>
                <input
                  type="text"
                  formControlName="companyName"
                  placeholder="Ex. Atlas Digital SARL"
                  class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label class="block text-sm font-medium text-slate-700">Devise par défaut *</label>
                <select
                  formControlName="defaultCurrency"
                  class="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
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
                  class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div class="sm:col-span-2">
                <label class="block text-sm font-medium text-slate-700">Matricule fiscal / SIRET (optionnel)</label>
                <input
                  type="text"
                  formControlName="taxId"
                  placeholder="Ex. 1234567/A/M/000"
                  class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <div class="pt-2 border-t border-slate-100">
              <p class="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-4">
                Compte Administrateur (TenantAdmin)
              </p>

              <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label class="block text-sm font-medium text-slate-700">Prénom *</label>
                  <input
                    type="text"
                    formControlName="firstName"
                    class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div>
                  <label class="block text-sm font-medium text-slate-700">Nom *</label>
                  <input
                    type="text"
                    formControlName="lastName"
                    class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div class="sm:col-span-2">
                  <label class="block text-sm font-medium text-slate-700">Adresse e-mail *</label>
                  <input
                    type="email"
                    formControlName="email"
                    placeholder="admin@entreprise.tn"
                    class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div class="sm:col-span-2">
                  <label class="block text-sm font-medium text-slate-700">Mot de passe *</label>
                  <input
                    type="password"
                    formControlName="password"
                    placeholder="Ex. Facturio2026"
                    class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <div class="mt-2 flex flex-wrap gap-2 text-xs">
                    <span [class]="hasMinLength() ? 'text-emerald-700 bg-emerald-50 ring-emerald-200' : 'text-slate-500 bg-slate-100 ring-slate-200'" class="px-2 py-0.5 rounded-md ring-1">8+ caractères</span>
                    <span [class]="hasUppercase() ? 'text-emerald-700 bg-emerald-50 ring-emerald-200' : 'text-slate-500 bg-slate-100 ring-slate-200'" class="px-2 py-0.5 rounded-md ring-1">1 majuscule</span>
                    <span [class]="hasLowercase() ? 'text-emerald-700 bg-emerald-50 ring-emerald-200' : 'text-slate-500 bg-slate-100 ring-slate-200'" class="px-2 py-0.5 rounded-md ring-1">1 minuscule</span>
                    <span [class]="hasDigit() ? 'text-emerald-700 bg-emerald-50 ring-emerald-200' : 'text-slate-500 bg-slate-100 ring-slate-200'" class="px-2 py-0.5 rounded-md ring-1">1 chiffre</span>
                  </div>
                </div>
              </div>
            </div>

            <button
              type="submit"
              [disabled]="form.invalid || loading()"
              class="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              @if (loading()) {
                <span>Création de l'espace...</span>
              } @else {
                <span>Créer mon espace Facturio</span>
                <lucide-icon [img]="ArrowRightIcon" class="w-4 h-4" />
              }
            </button>
          </form>

          <p class="mt-6 text-center text-sm text-slate-600">
            Vous avez déjà un compte ?
            <a routerLink="/login" class="font-semibold text-indigo-600 hover:text-indigo-500">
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

  protected readonly FileTextIcon = FileText;
  protected readonly Building2Icon = Building2;
  protected readonly ArrowRightIcon = ArrowRight;
  protected readonly AlertCircleIcon = AlertCircle;

  protected readonly loading = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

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
    if (this.form.invalid || this.loading()) return;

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
