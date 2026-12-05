import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  AlertCircle,
  ArrowRight,
  FileText,
  Lock,
  LucideAngularModule,
  Mail,
} from 'lucide-angular';
import { AuthService } from '../../../core/auth/auth.service';
import { extractApiErrorMessage } from '../../../core/models/api.models';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, LucideAngularModule],
  template: `
    <div class="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div class="sm:mx-auto sm:w-full sm:max-w-md">
        <div class="flex items-center justify-center gap-2.5">
          <div class="h-10 w-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
            <lucide-icon [img]="FileTextIcon" class="w-5 h-5" />
          </div>
          <span class="text-2xl font-bold tracking-tight text-slate-900">Facturio</span>
        </div>
        <h1 class="mt-6 text-center text-2xl font-semibold tracking-tight text-slate-900">
          Connexion à votre espace
        </h1>
        <p class="mt-2 text-center text-sm text-slate-600">
          Plateforme SaaS Multi-Tenant de Facturation, Devis &amp; Relances
        </p>
      </div>

      <div class="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div class="bg-white py-8 px-6 shadow-sm ring-1 ring-slate-200/80 rounded-2xl sm:px-10">
          @if (errorMessage()) {
            <div class="mb-5 flex items-start gap-2.5 rounded-xl bg-red-50 p-3.5 text-sm text-red-700 ring-1 ring-red-200">
              <lucide-icon [img]="AlertCircleIcon" class="w-4 h-4 mt-0.5 shrink-0" />
              <span>{{ errorMessage() }}</span>
            </div>
          }

          <form [formGroup]="form" (ngSubmit)="onSubmit()" class="space-y-5">
            <div>
              <label for="email" class="block text-sm font-medium text-slate-700">
                Adresse e-mail professionnelle
              </label>
              <div class="mt-1.5 relative">
                <div class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                  <lucide-icon [img]="MailIcon" class="w-4 h-4" />
                </div>
                <input
                  id="email"
                  type="email"
                  formControlName="email"
                  autocomplete="email"
                  placeholder="vous@entreprise.tn"
                  class="block w-full rounded-xl border border-slate-300 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <div>
              <label for="password" class="block text-sm font-medium text-slate-700">
                Mot de passe
              </label>
              <div class="mt-1.5 relative">
                <div class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                  <lucide-icon [img]="LockIcon" class="w-4 h-4" />
                </div>
                <input
                  id="password"
                  type="password"
                  formControlName="password"
                  autocomplete="current-password"
                  placeholder="••••••••"
                  class="block w-full rounded-xl border border-slate-300 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <button
              type="submit"
              [disabled]="form.invalid || loading()"
              class="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              @if (loading()) {
                <span>Connexion en cours...</span>
              } @else {
                <span>Se connecter</span>
                <lucide-icon [img]="ArrowRightIcon" class="w-4 h-4" />
              }
            </button>
          </form>

          <div class="mt-6 pt-5 border-t border-slate-100 space-y-2.5">
            <p class="text-[11px] font-semibold uppercase tracking-wider text-slate-400 text-center">
              Comptes de démonstration Multi-Tenant
            </p>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                (click)="fillDemo('admin@atlas-digital.tn')"
                class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700 transition-colors cursor-pointer"
              >
                Atlas Digital (TND)
              </button>
              <button
                type="button"
                (click)="fillDemo('admin@nova-conseil.fr')"
                class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700 transition-colors cursor-pointer"
              >
                Nova Conseil (EUR)
              </button>
            </div>
          </div>

          <p class="mt-6 text-center text-sm text-slate-600">
            Nouvelle entreprise sur Facturio ?
            <a routerLink="/register" class="font-semibold text-indigo-600 hover:text-indigo-500">
              Créer un espace
            </a>
          </p>
        </div>
      </div>
    </div>
  `,
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly FileTextIcon = FileText;
  protected readonly MailIcon = Mail;
  protected readonly LockIcon = Lock;
  protected readonly ArrowRightIcon = ArrowRight;
  protected readonly AlertCircleIcon = AlertCircle;

  protected readonly loading = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  protected fillDemo(email: string): void {
    this.form.setValue({
      email,
      password: 'Facturio2026',
    });
    this.errorMessage.set(null);
  }

  protected onSubmit(): void {
    if (this.form.invalid || this.loading()) return;

    this.loading.set(true);
    this.errorMessage.set(null);

    this.authService.login(this.form.getRawValue()).subscribe({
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
