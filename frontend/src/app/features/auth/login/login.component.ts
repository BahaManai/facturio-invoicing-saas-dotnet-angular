import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  AlertCircle,
  ArrowRight,
  BellRing,
  CheckCircle2,
  FileCheck2,
  Lock,
  LucideAngularModule,
  Mail,
  ShieldCheck,
  Sparkles,
} from 'lucide-angular';
import { AuthService } from '../../../core/auth/auth.service';
import { extractApiErrorMessage } from '../../../core/models/api.models';
import { getControlError, isControlInvalid } from '../../../core/utils/form-validation.utils';
import { FacturioLogoComponent } from '../../../shared/components/facturio-logo.component';
import { ThemeToggleComponent } from '../../../shared/components/theme-toggle.component';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, LucideAngularModule, FacturioLogoComponent, ThemeToggleComponent],
  template: `
    <div class="min-h-screen flex bg-[#f6f8fb] dark:bg-[#090d16] transition-colors">
      <!-- Left FinTech Brand Panel -->
      <div class="hidden lg:flex lg:w-[46%] xl:w-[48%] relative overflow-hidden bg-[#0b1120] bg-ledger-grid text-white flex-col justify-between p-12">
        <div class="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-indigo-600/25 blur-3xl"></div>
        <div class="pointer-events-none absolute -bottom-24 -right-24 h-96 w-96 rounded-full bg-emerald-500/15 blur-3xl"></div>

        <div class="relative z-10">
          <app-facturio-logo size="lg" theme="dark" subtitle="Facturation B2B Multi-Tenant" />
        </div>

        <div class="relative z-10 max-w-md space-y-8 animate-fade-up">
          <div class="space-y-3">
            <h2 class="font-display text-3xl font-bold tracking-tight text-white leading-tight">
              Maîtrisez vos devis, factures et encaissements en temps réel.
            </h2>
            <p class="text-sm text-slate-300 leading-relaxed">
              Une plateforme financière épurée : isolation multi-entreprise native, PDF conformes, portail client instantané et relances graduées assistées par IA.
            </p>
          </div>

          <!-- Stylized FinTech Ledger Preview Card -->
          <div class="rounded-2xl bg-white/[0.06] backdrop-blur-md p-5 ring-1 ring-white/12 shadow-2xl space-y-4">
            <div class="flex items-center justify-between">
              <div>
                <p class="text-[11px] font-mono text-indigo-300">FAC-2026-0001</p>
                <p class="text-sm font-semibold text-white">Carthage Tech SARL</p>
              </div>
              <span class="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-2.5 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
                <lucide-icon [img]="CheckCircle2Icon" class="w-3.5 h-3.5" />
                <span>Payée</span>
              </span>
            </div>

            <div class="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
              <div class="h-full w-full rounded-full bg-gradient-to-r from-indigo-400 to-emerald-400"></div>
            </div>

            <div class="flex items-baseline justify-between text-xs">
              <span class="text-slate-400">Encaissement vérifié · Verrouillée</span>
              <span class="font-display text-base font-bold text-white money">6 832,500 TND</span>
            </div>

            <div class="pt-3 border-t border-white/10 flex items-center gap-2.5 text-xs text-slate-300">
              <span class="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-500/25 text-indigo-300 shrink-0">
                <lucide-icon [img]="BellRingIcon" class="w-3.5 h-3.5" />
              </span>
              <span class="truncate">
                <strong class="text-white">Temps réel SignalR</strong> · Devis DEV-2026-0002 signé sur le portail
              </span>
            </div>
          </div>

          <div class="grid grid-cols-1 gap-3 text-xs text-slate-300">
            <div class="flex items-center gap-2.5">
              <lucide-icon [img]="ShieldCheckIcon" class="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Isolation Multi-Tenant fail-closed &amp; contrôle de rôles RBAC</span>
            </div>
            <div class="flex items-center gap-2.5">
              <lucide-icon [img]="FileCheck2Icon" class="w-4 h-4 text-indigo-400 shrink-0" />
              <span>Numérotation atomique, verrouillage comptable &amp; PDF QuestPDF</span>
            </div>
            <div class="flex items-center gap-2.5">
              <lucide-icon [img]="SparklesIcon" class="w-4 h-4 text-violet-400 shrink-0" />
              <span>Relances impayés graduées (J+3 / J+15 / J+30) avec validation humaine</span>
            </div>
          </div>
        </div>

        <p class="relative z-10 text-xs text-slate-500">
          ASP.NET Core 10 · Angular 21 · PostgreSQL 17 · SignalR
        </p>
      </div>

      <!-- Right Form Panel -->
      <div class="relative flex-1 flex flex-col justify-center py-10 px-5 sm:px-10 lg:px-14">
        <div class="absolute top-5 right-5">
          <app-theme-toggle />
        </div>

        <div class="w-full max-w-md mx-auto animate-fade-up">
          <div class="lg:hidden mb-8 flex justify-center">
            <app-facturio-logo size="md" theme="light" />
          </div>

          <div class="mb-7">
            <h1 class="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Bon retour sur Facturio
            </h1>
            <p class="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Connectez-vous à votre espace entreprise sécurisé.
            </p>
          </div>

          <div class="card-fintech rounded-2xl p-6 sm:p-8">
            @if (errorMessage()) {
              <div class="mb-5 flex items-start gap-2.5 rounded-xl bg-rose-50 p-3.5 text-sm text-rose-700 ring-1 ring-rose-200 animate-fade-up">
                <lucide-icon [img]="AlertCircleIcon" class="w-4 h-4 mt-0.5 shrink-0" />
                <span>{{ errorMessage() }}</span>
              </div>
            }

            <form [formGroup]="form" (ngSubmit)="onSubmit()" novalidate class="space-y-4">
              <div>
                <label for="email" class="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  E-mail professionnel
                </label>
                <div class="mt-1.5 relative">
                  <div class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                    <lucide-icon [img]="MailIcon" class="w-4 h-4" />
                  </div>
                  <input
                    id="email"
                    type="email"
                    formControlName="email"
                    autocomplete="email"
                    placeholder="vous@entreprise.tn"
                    [class.border-rose-400]="isInvalid(form.controls.email)"
                    class="block w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
                  />
                </div>
                @if (controlError(form.controls.email); as err) {
                  <p class="mt-1 text-xs font-medium text-rose-600">{{ err }}</p>
                }
              </div>

              <div>
                <label for="password" class="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Mot de passe
                </label>
                <div class="mt-1.5 relative">
                  <div class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                    <lucide-icon [img]="LockIcon" class="w-4 h-4" />
                  </div>
                  <input
                    id="password"
                    type="password"
                    formControlName="password"
                    autocomplete="current-password"
                    placeholder="••••••••"
                    [class.border-rose-400]="isInvalid(form.controls.password)"
                    class="block w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
                  />
                </div>
                @if (controlError(form.controls.password); as err) {
                  <p class="mt-1 text-xs font-medium text-rose-600">{{ err }}</p>
                }
              </div>

              <button
                type="submit"
                [disabled]="loading()"
                class="w-full mt-2 inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer"
              >
                @if (loading()) {
                  <span>Connexion en cours...</span>
                } @else {
                  <span>Accéder à mon espace</span>
                  <lucide-icon [img]="ArrowRightIcon" class="w-4 h-4" />
                }
              </button>
            </form>

            <!-- Demo Tenants Quick-Fill Cards -->
            <div class="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
              <p class="text-[11px] font-semibold uppercase tracking-wider text-slate-400 text-center">
                Explorer avec un compte de démonstration
              </p>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  (click)="fillDemo('admin@atlas-digital.tn')"
                  class="text-left rounded-xl border p-3 transition-all cursor-pointer"
                  [class]="
                    selectedDemo() === 'admin@atlas-digital.tn'
                      ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-500/15 ring-2 ring-indigo-500/15'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/60 hover:bg-indigo-50/40 dark:hover:bg-slate-800 hover:border-indigo-200 dark:hover:border-indigo-500/40'
                  "
                >
                  <div class="flex items-center justify-between gap-1">
                    <span class="text-xs font-bold text-slate-900 dark:text-slate-100">Atlas Digital</span>
                    <span class="rounded bg-indigo-100 dark:bg-indigo-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-700 dark:text-indigo-300">
                      TND
                    </span>
                  </div>
                  <p class="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">TVA 19% · Timbre 1 TND</p>
                </button>

                <button
                  type="button"
                  (click)="fillDemo('admin@nova-conseil.fr')"
                  class="text-left rounded-xl border p-3 transition-all cursor-pointer"
                  [class]="
                    selectedDemo() === 'admin@nova-conseil.fr'
                      ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-500/15 ring-2 ring-indigo-500/15'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/60 hover:bg-indigo-50/40 dark:hover:bg-slate-800 hover:border-indigo-200 dark:hover:border-indigo-500/40'
                  "
                >
                  <div class="flex items-center justify-between gap-1">
                    <span class="text-xs font-bold text-slate-900 dark:text-slate-100">Nova Conseil</span>
                    <span class="rounded bg-emerald-100 dark:bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                      EUR
                    </span>
                  </div>
                  <p class="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">TVA 20% · Espace isolé</p>
                </button>
              </div>
            </div>
          </div>

          <p class="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
            Nouvelle entreprise sur Facturio ?
            <a routerLink="/register" class="font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-500">
              Créer un espace gratuit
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

  protected readonly MailIcon = Mail;
  protected readonly LockIcon = Lock;
  protected readonly ArrowRightIcon = ArrowRight;
  protected readonly AlertCircleIcon = AlertCircle;
  protected readonly CheckCircle2Icon = CheckCircle2;
  protected readonly BellRingIcon = BellRing;
  protected readonly ShieldCheckIcon = ShieldCheck;
  protected readonly FileCheck2Icon = FileCheck2;
  protected readonly SparklesIcon = Sparkles;

  protected readonly loading = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly selectedDemo = signal<string | null>(null);
  protected readonly isInvalid = isControlInvalid;
  protected readonly controlError = getControlError;

  protected readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  protected fillDemo(email: string): void {
    this.selectedDemo.set(email);
    this.form.setValue({
      email,
      password: 'Facturio2026',
    });
    this.errorMessage.set(null);
  }

  protected onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.loading()) return;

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
