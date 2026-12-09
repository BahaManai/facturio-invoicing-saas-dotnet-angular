import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BellRing,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  Lightbulb,
  Loader2,
  LucideAngularModule,
  Package,
  Receipt,
  RefreshCw,
  Sparkles,
  Target,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-angular';
import { AuthService } from '../../core/auth/auth.service';
import {
  DashboardMetrics,
  TreasuryAiInsights,
  extractApiErrorMessage,
} from '../../core/models/api.models';
import { DashboardService } from '../../core/services/dashboard.service';
import { NotificationsService } from '../../core/services/notifications.service';
import { formatMoney } from '../../core/utils/format.utils';
import { AnimatedMoneyComponent } from '../../shared/components/animated-money.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

@Component({
  selector: 'app-dashboard-page',
  imports: [
    RouterLink,
    DatePipe,
    LucideAngularModule,
    StatusBadgeComponent,
    AnimatedMoneyComponent,
  ],
  template: `
    <div class="max-w-7xl mx-auto space-y-6">
      <!-- Greeting & Quick Actions -->
      <div class="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p class="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            {{ todayLabel }}
          </p>
          <h1 class="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Bonjour {{ authService.user()?.firstName ?? '' }}
          </h1>
          <p class="mt-1 text-sm text-slate-500">
            Santé financière en temps réel pour
            <strong class="text-slate-700">{{ authService.tenant()?.name ?? 'votre entreprise' }}</strong>
            @if (metrics()) {
              · Devise <span class="font-mono text-xs font-semibold text-slate-700">{{ metrics()!.currency }}</span>
            }
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            (click)="loadMetrics()"
            [disabled]="loading()"
            class="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 active:scale-[0.98] disabled:opacity-50 transition-all cursor-pointer"
          >
            <lucide-icon [img]="RefreshCwIcon" class="w-3.5 h-3.5" [class.animate-spin]="loading()" />
            <span>Actualiser</span>
          </button>
          <a
            routerLink="/app/quotes/new"
            class="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/80 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 active:scale-[0.98] transition-all"
          >
            <lucide-icon [img]="FileSpreadsheetIcon" class="w-3.5 h-3.5" />
            <span>+ Nouveau devis</span>
          </a>
          <a
            routerLink="/app/invoices/new"
            class="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 active:scale-[0.98] transition-all"
          >
            <lucide-icon [img]="ReceiptIcon" class="w-3.5 h-3.5" />
            <span>+ Nouvelle facture</span>
          </a>
        </div>
      </div>

      @if (errorMessage()) {
        <div class="flex items-start gap-2.5 rounded-xl bg-rose-50 p-4 text-sm text-rose-700 ring-1 ring-rose-200">
          <lucide-icon [img]="AlertCircleIcon" class="w-4 h-4 mt-0.5 shrink-0" />
          <span>{{ errorMessage() }}</span>
        </div>
      }

      @if (loading() && !metrics()) {
        <!-- Skeleton Shimmer Loading -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          @for (item of [1, 2, 3, 4]; track item) {
            <div class="card-fintech rounded-2xl p-5 space-y-3">
              <div class="flex justify-between items-center">
                <div class="h-3 w-24 rounded-md skeleton-shimmer"></div>
                <div class="h-9 w-9 rounded-xl skeleton-shimmer"></div>
              </div>
              <div class="h-7 w-40 rounded-lg skeleton-shimmer"></div>
              <div class="h-3 w-32 rounded-md skeleton-shimmer"></div>
            </div>
          }
        </div>
        <div class="card-fintech rounded-2xl p-6 h-64 skeleton-shimmer"></div>
      } @else if (metrics(); as m) {
        <!-- 4 Primary FinTech KPI Cards -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <!-- CA Facturé -->
          <div class="card-fintech card-fintech-hover rounded-2xl p-5 animate-fade-up stagger-1">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold uppercase tracking-wider text-slate-500">CA Facturé</span>
              <div class="h-9 w-9 rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100 flex items-center justify-center">
                <lucide-icon [img]="TrendingUpIcon" class="w-4 h-4" />
              </div>
            </div>
            <p class="mt-3 font-display text-2xl font-bold tracking-tight text-slate-900">
              <app-animated-money [value]="m.totalInvoiced" [currency]="m.currency" />
            </p>
            <p class="mt-1.5 text-xs text-slate-500">
              <span class="font-semibold text-slate-700">{{ totalActiveInvoices(m) }}</span>
              facture{{ totalActiveInvoices(m) > 1 ? 's' : '' }} émise{{ totalActiveInvoices(m) > 1 ? 's' : '' }}
              @if (m.draftInvoicesCount > 0) {
                · {{ m.draftInvoicesCount }} brouillon{{ m.draftInvoicesCount > 1 ? 's' : '' }}
              }
            </p>
          </div>

          <!-- Total Encaissé -->
          <div class="card-fintech card-fintech-hover rounded-2xl p-5 animate-fade-up stagger-2">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Encaissé</span>
              <div class="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100 flex items-center justify-center">
                <lucide-icon [img]="CheckCircle2Icon" class="w-4 h-4" />
              </div>
            </div>
            <p class="mt-3 font-display text-2xl font-bold tracking-tight text-emerald-700">
              <app-animated-money [value]="m.totalCollected" [currency]="m.currency" />
            </p>
            <div class="mt-2.5 space-y-1">
              <div class="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  class="h-full rounded-full bg-emerald-500 transition-all duration-700"
                  [style.width.%]="collectionRate()"
                ></div>
              </div>
              <div class="flex justify-between text-[11px] text-slate-500 money">
                <span>Taux d'encaissement</span>
                <span class="font-semibold text-emerald-700">{{ collectionRate() }}%</span>
              </div>
            </div>
          </div>

          <!-- Reste à encaisser -->
          <div class="card-fintech card-fintech-hover rounded-2xl p-5 animate-fade-up stagger-3">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold uppercase tracking-wider text-slate-500">Reste à encaisser</span>
              <div class="h-9 w-9 rounded-xl bg-amber-50 text-amber-600 ring-1 ring-amber-100 flex items-center justify-center">
                <lucide-icon [img]="WalletIcon" class="w-4 h-4" />
              </div>
            </div>
            <p class="mt-3 font-display text-2xl font-bold tracking-tight text-slate-900">
              <app-animated-money [value]="m.totalOutstanding" [currency]="m.currency" />
            </p>
            <p class="mt-1.5 text-xs text-slate-500">
              {{ m.issuedInvoicesCount }} émise{{ m.issuedInvoicesCount > 1 ? 's' : '' }}
              · {{ m.partiallyPaidInvoicesCount }} partielle{{ m.partiallyPaidInvoicesCount > 1 ? 's' : '' }}
            </p>
          </div>

          <!-- Impayés en retard -->
          <div
            class="rounded-2xl p-5 card-fintech-hover animate-fade-up stagger-4"
            [class]="
              m.overdueInvoicesCount > 0
                ? 'bg-gradient-to-br from-rose-50 to-white dark:from-rose-950/45 dark:to-slate-900 border border-rose-200/90 dark:border-rose-500/30 shadow-xs'
                : 'card-fintech'
            "
          >
            <div class="flex items-center justify-between">
              <span
                class="text-xs font-semibold uppercase tracking-wider"
                [class]="m.overdueInvoicesCount > 0 ? 'text-rose-700' : 'text-slate-500'"
              >
                Impayés en retard
              </span>
              <div
                class="h-9 w-9 rounded-xl flex items-center justify-center"
                [class]="
                  m.overdueInvoicesCount > 0
                    ? 'bg-rose-100 text-rose-600 ring-1 ring-rose-200'
                    : 'bg-slate-100 text-slate-500'
                "
              >
                <lucide-icon [img]="AlertTriangleIcon" class="w-4 h-4" />
              </div>
            </div>
            <p
              class="mt-3 font-display text-2xl font-bold tracking-tight"
              [class]="m.overdueInvoicesCount > 0 ? 'text-rose-700' : 'text-slate-900'"
            >
              <app-animated-money [value]="m.totalOverdueAmount" [currency]="m.currency" />
            </p>
            <div class="mt-1.5 flex items-center justify-between text-xs">
              <span [class]="m.overdueInvoicesCount > 0 ? 'text-rose-700 font-medium' : 'text-slate-500'">
                {{ m.overdueInvoicesCount }} facture{{ m.overdueInvoicesCount > 1 ? 's' : '' }} échue{{ m.overdueInvoicesCount > 1 ? 's' : '' }}
              </span>
              @if (m.overdueInvoicesCount > 0) {
                <a
                  routerLink="/app/reminders"
                  class="inline-flex items-center gap-0.5 font-semibold text-rose-700 hover:text-rose-800"
                >
                  <span>Relancer</span>
                  <lucide-icon [img]="ArrowUpRightIcon" class="w-3.5 h-3.5" />
                </a>
              }
            </div>
          </div>
        </div>

        <!-- Secondary Metrics Strip -->
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <a
            routerLink="/app/clients"
            class="group card-fintech card-fintech-hover rounded-2xl p-4 flex items-center justify-between"
          >
            <div class="flex items-center gap-3">
              <div class="h-10 w-10 rounded-xl bg-slate-100 text-slate-600 group-hover:bg-indigo-50 group-hover:text-indigo-600 flex items-center justify-center transition-colors">
                <lucide-icon [img]="UsersIcon" class="w-4 h-4" />
              </div>
              <div>
                <p class="text-[11px] font-medium text-slate-500">Clients actifs</p>
                <p class="font-display text-lg font-bold text-slate-900 money">{{ m.clientsCount }}</p>
              </div>
            </div>
            <lucide-icon [img]="ArrowRightIcon" class="w-4 h-4 text-slate-300 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all" />
          </a>

          <a
            routerLink="/app/catalog"
            class="group card-fintech card-fintech-hover rounded-2xl p-4 flex items-center justify-between"
          >
            <div class="flex items-center gap-3">
              <div class="h-10 w-10 rounded-xl bg-slate-100 text-slate-600 group-hover:bg-indigo-50 group-hover:text-indigo-600 flex items-center justify-center transition-colors">
                <lucide-icon [img]="PackageIcon" class="w-4 h-4" />
              </div>
              <div>
                <p class="text-[11px] font-medium text-slate-500">Catalogue actif</p>
                <p class="font-display text-lg font-bold text-slate-900 money">{{ m.catalogItemsCount }}</p>
              </div>
            </div>
            <lucide-icon [img]="ArrowRightIcon" class="w-4 h-4 text-slate-300 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all" />
          </a>

          <a
            routerLink="/app/quotes"
            class="group card-fintech card-fintech-hover rounded-2xl p-4 flex items-center justify-between"
          >
            <div class="flex items-center gap-3">
              <div class="h-10 w-10 rounded-xl bg-slate-100 text-slate-600 group-hover:bg-indigo-50 group-hover:text-indigo-600 flex items-center justify-center transition-colors">
                <lucide-icon [img]="FileSpreadsheetIcon" class="w-4 h-4" />
              </div>
              <div>
                <p class="text-[11px] font-medium text-slate-500">Conversion devis</p>
                <p class="font-display text-lg font-bold text-slate-900 money">{{ m.quoteConversionRatePercent }}%</p>
              </div>
            </div>
            <span class="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
              {{ m.sentQuotesCount }} envoyé{{ m.sentQuotesCount > 1 ? 's' : '' }}
            </span>
          </a>

          <a
            routerLink="/app/reminders"
            class="group card-fintech card-fintech-hover rounded-2xl p-4 flex items-center justify-between"
          >
            <div class="flex items-center gap-3">
              <div class="h-10 w-10 rounded-xl bg-slate-100 text-slate-600 group-hover:bg-violet-50 group-hover:text-violet-600 flex items-center justify-center transition-colors">
                <lucide-icon [img]="BellRingIcon" class="w-4 h-4" />
              </div>
              <div>
                <p class="text-[11px] font-medium text-slate-500">Relances à valider</p>
                <p class="font-display text-lg font-bold text-slate-900 money">{{ m.pendingReminderDraftsCount }}</p>
              </div>
            </div>
            <span class="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
              {{ m.sentRemindersCount }} envoyée{{ m.sentRemindersCount > 1 ? 's' : '' }}
            </span>
          </a>
        </div>

        <!-- AI Treasury Copilot Card -->
        <div class="relative rounded-2xl card-fintech overflow-hidden border-indigo-200/70 dark:border-indigo-500/25">
          <div class="px-6 py-4 bg-gradient-to-r from-indigo-50/90 via-violet-50/70 to-white dark:from-indigo-950/55 dark:via-violet-950/35 dark:to-slate-900 border-b border-indigo-100/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div class="flex items-center gap-3">
              <div class="h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-xs flex items-center justify-center shrink-0">
                <lucide-icon [img]="SparklesIcon" class="w-5 h-5" />
              </div>
              <div>
                <div class="flex flex-wrap items-center gap-2">
                  <h2 class="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                    Copilote IA Trésorerie
                  </h2>
                  @if (aiInsights(); as ai) {
                    <span
                      class="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset"
                      [class]="
                        ai.isAiGenerated
                          ? 'bg-gradient-to-r from-violet-100 to-indigo-100 dark:from-violet-500/25 dark:to-indigo-500/25 text-violet-800 dark:text-violet-200 ring-violet-300/70 dark:ring-violet-500/40'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 ring-slate-200 dark:ring-slate-700'
                      "
                    >
                      <lucide-icon [img]="SparklesIcon" class="w-3 h-3" />
                      <span>{{ ai.isAiGenerated ? 'Assisté par IA' : 'Analyse déterministe' }}</span>
                    </span>
                  }
                </div>
                <p class="text-xs text-slate-500 dark:text-slate-400">
                  Diagnostic CFO en temps réel : score de santé financière, constats chiffrés et actions prioritaires.
                </p>
              </div>
            </div>

            <button
              type="button"
              (click)="onAnalyzeTreasury()"
              [disabled]="analyzingAi()"
              class="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:from-indigo-700 hover:to-violet-700 active:scale-[0.98] disabled:opacity-60 transition-all cursor-pointer shrink-0"
            >
              <lucide-icon
                [img]="analyzingAi() ? Loader2Icon : SparklesIcon"
                [class]="analyzingAi() ? 'w-4 h-4 animate-spin' : 'w-4 h-4'"
              />
              <span>
                {{
                  analyzingAi()
                    ? 'Analyse IA en cours...'
                    : aiInsights()
                      ? 'Actualiser le diagnostic IA'
                      : 'Analyser ma trésorerie par IA'
                }}
              </span>
            </button>
          </div>

          <div class="p-6">
            @if (aiError()) {
              <div class="flex items-start gap-2.5 rounded-xl bg-rose-50 p-3.5 text-xs text-rose-700 ring-1 ring-rose-200">
                <lucide-icon [img]="AlertCircleIcon" class="w-4 h-4 mt-0.5 shrink-0" />
                <span>{{ aiError() }}</span>
              </div>
            } @else if (analyzingAi()) {
              <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div class="lg:col-span-3 flex flex-col items-center gap-3">
                  <div class="h-28 w-28 rounded-full skeleton-shimmer"></div>
                  <div class="h-4 w-24 rounded skeleton-shimmer"></div>
                </div>
                <div class="lg:col-span-9 space-y-3">
                  <div class="h-5 w-3/4 rounded skeleton-shimmer"></div>
                  <div class="h-4 w-full rounded skeleton-shimmer"></div>
                  <div class="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
                    <div class="h-24 rounded-xl skeleton-shimmer"></div>
                    <div class="h-24 rounded-xl skeleton-shimmer"></div>
                    <div class="h-24 rounded-xl skeleton-shimmer"></div>
                  </div>
                </div>
              </div>
            } @else if (aiInsights(); as ai) {
              <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start animate-fade-up">
                <!-- Circular Score Gauge -->
                <div class="lg:col-span-3 flex flex-col items-center text-center rounded-2xl bg-slate-50/80 dark:bg-slate-800/60 p-5 ring-1 ring-slate-200/70 dark:ring-slate-700/80">
                  <div class="relative h-28 w-28 flex items-center justify-center">
                    <svg class="h-28 w-28 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
                      <circle
                        cx="50"
                        cy="50"
                        r="42"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="8"
                        class="text-slate-200 dark:text-slate-700"
                      />
                      <circle
                        cx="50"
                        cy="50"
                        r="42"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="8"
                        stroke-linecap="round"
                        [attr.stroke-dasharray]="263.9"
                        [attr.stroke-dashoffset]="scoreDashOffset(ai.healthScore)"
                        [class]="scoreStrokeClass(ai.healthScore) + ' transition-all duration-700'"
                      />
                    </svg>
                    <div class="absolute inset-0 flex flex-col items-center justify-center">
                      <span class="font-display text-3xl font-extrabold money" [class]="scoreTextClass(ai.healthScore)">
                        {{ ai.healthScore }}
                      </span>
                      <span class="text-[10px] font-semibold uppercase tracking-wider text-slate-400">/ 100</span>
                    </div>
                  </div>

                  <span
                    class="mt-3 inline-flex items-center rounded-full px-3 py-1 text-xs font-bold ring-1 ring-inset"
                    [class]="scoreBadgeClass(ai.healthScore)"
                  >
                    {{ ai.healthLabel }}
                  </span>
                  <p class="mt-2 text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate max-w-full" [title]="ai.providerUsed">
                    {{ ai.providerUsed }}
                  </p>
                  <p class="mt-0.5 text-[10px] text-slate-400 money">
                    Généré à {{ ai.generatedAt | date: 'HH:mm' }}
                  </p>
                </div>

                <!-- Summary, Key Insights & Priority Actions -->
                <div class="lg:col-span-9 space-y-5">
                  <div class="rounded-xl bg-indigo-50/60 dark:bg-indigo-500/10 p-4 ring-1 ring-indigo-200/70 dark:ring-indigo-500/25">
                    <p class="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-relaxed">
                      {{ ai.summary }}
                    </p>
                  </div>

                  <!-- Key Insights -->
                  <div class="space-y-2">
                    <h3 class="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <lucide-icon [img]="LightbulbIcon" class="w-3.5 h-3.5 text-amber-500" />
                      <span>Constats clés</span>
                    </h3>
                    <ul class="space-y-1.5">
                      @for (insight of ai.keyInsights; track $index) {
                        <li class="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                          <span class="mt-1.5 h-1.5 w-1.5 rounded-full bg-indigo-500 shrink-0"></span>
                          <span>{{ insight }}</span>
                        </li>
                      }
                    </ul>
                  </div>

                  <!-- Priority Actions -->
                  <div class="space-y-2.5">
                    <h3 class="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <lucide-icon [img]="TargetIcon" class="w-3.5 h-3.5 text-indigo-500" />
                      <span>Plan d'action prioritaire</span>
                    </h3>
                    <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                      @for (action of ai.priorityActions; track $index) {
                        <a
                          [routerLink]="action.targetRoute"
                          class="group rounded-xl bg-slate-50/80 dark:bg-slate-800/60 hover:bg-indigo-50/60 dark:hover:bg-slate-800 p-3.5 ring-1 ring-slate-200/80 dark:ring-slate-700/80 hover:ring-indigo-300 dark:hover:ring-indigo-500/40 transition-all flex flex-col justify-between gap-2.5"
                        >
                          <div class="space-y-1.5">
                            <div class="flex items-center justify-between gap-2">
                              <span
                                class="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                                [class]="priorityBadgeClass(action.priority)"
                              >
                                {{ priorityLabel(action.priority) }}
                              </span>
                              <lucide-icon [img]="ArrowUpRightIcon" class="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                            </div>
                            <p class="text-xs font-bold text-slate-900 dark:text-slate-100 leading-snug">
                              {{ action.title }}
                            </p>
                            <p class="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                              {{ action.description }}
                            </p>
                          </div>
                        </a>
                      }
                    </div>
                  </div>
                </div>
              </div>
            } @else {
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 p-4 ring-1 ring-slate-200/70 dark:ring-slate-700/70">
                <div class="space-y-1">
                  <p class="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Obtenez un diagnostic instantané de votre cash-flow et vos priorités de recouvrement.
                  </p>
                  <p class="text-xs text-slate-500 dark:text-slate-400">
                    Déclenchement à la demande : l'IA synthétise vos encaissements, factures échues et devis en attente (tracé dans le Journal d'Audit).
                  </p>
                </div>
                <span class="rounded-lg bg-white dark:bg-slate-900 px-3 py-1.5 text-[11px] font-mono text-indigo-700 dark:text-indigo-300 ring-1 ring-indigo-200/70 dark:ring-indigo-500/30 shrink-0 self-start sm:self-center">
                  Score /100 · 3 actions
                </span>
              </div>
            }
          </div>
        </div>

        <!-- 6-Month Revenue Chart with Gridlines, Animated Bars & Hover Tooltips -->
        <div class="card-fintech rounded-2xl p-6">
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-6">
            <div>
              <h2 class="text-base font-bold text-slate-900">Évolution financière sur 6 mois</h2>
              <p class="text-xs text-slate-500">
                Comparaison mensuelle entre montants facturés et paiements encaissés ({{ m.currency }})
              </p>
            </div>
            <div class="flex items-center gap-4 text-xs font-semibold text-slate-600">
              <span class="inline-flex items-center gap-1.5">
                <span class="h-2.5 w-2.5 rounded-sm bg-indigo-500"></span>
                <span>Facturé</span>
              </span>
              <span class="inline-flex items-center gap-1.5">
                <span class="h-2.5 w-2.5 rounded-sm bg-emerald-500"></span>
                <span>Encaissé</span>
              </span>
            </div>
          </div>

          <div class="relative pt-6">
            <!-- Horizontal dashed gridlines -->
            <div class="pointer-events-none absolute inset-x-0 top-6 bottom-12 flex flex-col justify-between">
              <div class="border-t border-dashed border-slate-200/90 dark:border-slate-700/70 flex justify-end">
                <span class="-mt-2.5 bg-white dark:bg-[#111827] pl-2 text-[10px] font-mono text-slate-400">
                  {{ formatCompact(maxMonthlyValue()) }}
                </span>
              </div>
              <div class="border-t border-dashed border-slate-200/80 dark:border-slate-700/60 flex justify-end">
                <span class="-mt-2.5 bg-white dark:bg-[#111827] pl-2 text-[10px] font-mono text-slate-400">
                  {{ formatCompact(maxMonthlyValue() / 2) }}
                </span>
              </div>
              <div class="border-t border-slate-200 dark:border-slate-700"></div>
            </div>

            <!-- Bars Grid -->
            <div class="relative z-10 grid grid-cols-6 gap-2 sm:gap-5 items-end h-52 pb-1">
              @for (point of m.monthlyRevenue; track point.year + '-' + point.month; let idx = $index) {
                <div class="group relative flex flex-col items-center h-full justify-end gap-2">
                  <!-- Hover Tooltip -->
                  <div class="pointer-events-none opacity-0 group-hover:opacity-100 -translate-y-1 group-hover:translate-y-0 transition-all duration-150 absolute -top-11 z-20 rounded-xl bg-slate-900 px-3 py-1.5 text-[11px] text-white shadow-lg whitespace-nowrap">
                    <div class="flex items-center gap-2 money">
                      <span class="h-1.5 w-1.5 rounded-full bg-indigo-400"></span>
                      <span>{{ formatAmount(point.invoicedAmount, m.currency) }}</span>
                    </div>
                    <div class="flex items-center gap-2 money">
                      <span class="h-1.5 w-1.5 rounded-full bg-emerald-400"></span>
                      <span>{{ formatAmount(point.collectedAmount, m.currency) }}</span>
                    </div>
                  </div>

                  <div class="w-full flex items-end justify-center gap-1.5 h-36">
                    <div
                      class="w-4 sm:w-8 rounded-t-lg bg-gradient-to-t from-indigo-600 to-indigo-400 group-hover:brightness-110 transition-all animate-bar-grow"
                      [style.height.%]="barHeightPercent(point.invoicedAmount)"
                      [style.animation-delay.ms]="idx * 55"
                    ></div>
                    <div
                      class="w-4 sm:w-8 rounded-t-lg bg-gradient-to-t from-emerald-600 to-emerald-400 group-hover:brightness-110 transition-all animate-bar-grow"
                      [style.height.%]="barHeightPercent(point.collectedAmount)"
                      [style.animation-delay.ms]="idx * 55 + 40"
                    ></div>
                  </div>

                  <div class="text-center pt-1">
                    <p class="text-xs font-semibold text-slate-700 capitalize">{{ point.label }}</p>
                    <p class="hidden sm:block text-[11px] text-slate-400 money">
                      {{ point.invoicedAmount > 0 ? formatCompact(point.invoicedAmount) : '0' }}
                    </p>
                  </div>
                </div>
              }
            </div>
          </div>
        </div>

        <!-- Bottom Panels: Recent Invoices & Urgent Overdue -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <!-- Recent Invoices -->
          <div class="card-fintech rounded-2xl overflow-hidden">
            <div class="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 class="text-base font-bold text-slate-900">5 dernières factures</h2>
              <a
                routerLink="/app/invoices"
                class="text-xs font-semibold text-indigo-600 hover:text-indigo-500 inline-flex items-center gap-1"
              >
                <span>Tout voir</span>
                <lucide-icon [img]="ArrowRightIcon" class="w-3.5 h-3.5" />
              </a>
            </div>

            @if (m.recentInvoices.length === 0) {
              <div class="p-10 text-center text-sm text-slate-500">
                Aucune facture enregistrée pour le moment.
              </div>
            } @else {
              <div class="divide-y divide-slate-100">
                @for (inv of m.recentInvoices; track inv.id) {
                  <a
                    [routerLink]="['/app/invoices', inv.id]"
                    class="group px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/90 transition-colors"
                  >
                    <div class="min-w-0">
                      <div class="flex items-center gap-2">
                        <span class="font-semibold text-sm text-indigo-700 font-mono group-hover:underline">
                          {{ inv.invoiceNumber }}
                        </span>
                        <app-status-badge kind="invoice" [value]="inv.status" />
                      </div>
                      <p class="mt-0.5 text-xs text-slate-500 truncate">
                        {{ inv.clientName }} · Échéance {{ inv.dueDate | date: 'dd/MM/yyyy' }}
                      </p>
                    </div>
                    <div class="text-right shrink-0">
                      <p class="text-sm font-semibold text-slate-900 money">
                        {{ formatAmount(inv.totalAmount, inv.currency) }}
                      </p>
                      @if (inv.remainingAmount > 0) {
                        <p class="text-xs text-amber-700 money">
                          Reste {{ formatAmount(inv.remainingAmount, inv.currency) }}
                        </p>
                      }
                    </div>
                  </a>
                }
              </div>
            }
          </div>

          <!-- Urgent Overdue Invoices -->
          <div class="card-fintech rounded-2xl overflow-hidden">
            <div class="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div class="flex items-center gap-2">
                <lucide-icon [img]="ClockIcon" class="w-4 h-4 text-rose-500" />
                <h2 class="text-base font-bold text-slate-900">Factures urgentes en retard</h2>
              </div>
              <a
                routerLink="/app/reminders"
                class="text-xs font-semibold text-indigo-600 hover:text-indigo-500 inline-flex items-center gap-1"
              >
                <span>Relances IA</span>
                <lucide-icon [img]="ArrowRightIcon" class="w-3.5 h-3.5" />
              </a>
            </div>

            @if (m.urgentOverdueInvoices.length === 0) {
              <div class="p-10 text-center space-y-2">
                <div class="mx-auto h-11 w-11 rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100 flex items-center justify-center">
                  <lucide-icon [img]="CheckCircle2Icon" class="w-5 h-5" />
                </div>
                <p class="text-sm font-semibold text-slate-900">Aucun impayé en retard</p>
                <p class="text-xs text-slate-500">Toutes vos factures émises sont à jour ou déjà encaissées.</p>
              </div>
            } @else {
              <div class="divide-y divide-slate-100">
                @for (inv of m.urgentOverdueInvoices; track inv.id) {
                  <a
                    [routerLink]="['/app/invoices', inv.id]"
                    class="group px-5 py-3.5 flex items-center justify-between gap-3 bg-rose-50/25 hover:bg-rose-50/60 transition-colors"
                  >
                    <div class="min-w-0">
                      <div class="flex items-center gap-2">
                        <span class="font-semibold text-sm text-slate-900 font-mono group-hover:text-rose-700">
                          {{ inv.invoiceNumber }}
                        </span>
                        <span class="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700 money">
                          J+{{ daysLate(inv.dueDate) }}
                        </span>
                      </div>
                      <p class="mt-0.5 text-xs text-rose-700/90 truncate">
                        {{ inv.clientName }} · Échue le {{ inv.dueDate | date: 'dd/MM/yyyy' }}
                      </p>
                    </div>
                    <div class="text-right shrink-0">
                      <p class="text-sm font-bold text-rose-700 money">
                        {{ formatAmount(inv.remainingAmount, inv.currency) }}
                      </p>
                      <p class="text-[11px] text-slate-500 money">
                        sur {{ formatAmount(inv.totalAmount, inv.currency) }}
                      </p>
                    </div>
                  </a>
                }
              </div>
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class DashboardPageComponent implements OnInit {
  protected readonly authService = inject(AuthService);
  private readonly dashboardService = inject(DashboardService);
  private readonly notifications = inject(NotificationsService);

  protected readonly TrendingUpIcon = TrendingUp;
  protected readonly CheckCircle2Icon = CheckCircle2;
  protected readonly WalletIcon = Wallet;
  protected readonly AlertTriangleIcon = AlertTriangle;
  protected readonly AlertCircleIcon = AlertCircle;
  protected readonly UsersIcon = Users;
  protected readonly PackageIcon = Package;
  protected readonly FileSpreadsheetIcon = FileSpreadsheet;
  protected readonly ReceiptIcon = Receipt;
  protected readonly BellRingIcon = BellRing;
  protected readonly RefreshCwIcon = RefreshCw;
  protected readonly ArrowRightIcon = ArrowRight;
  protected readonly ArrowUpRightIcon = ArrowUpRight;
  protected readonly ClockIcon = Clock;
  protected readonly SparklesIcon = Sparkles;
  protected readonly LightbulbIcon = Lightbulb;
  protected readonly TargetIcon = Target;
  protected readonly Loader2Icon = Loader2;

  protected readonly metrics = signal<DashboardMetrics | null>(null);
  protected readonly loading = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly aiInsights = signal<TreasuryAiInsights | null>(null);
  protected readonly analyzingAi = signal(false);
  protected readonly aiError = signal<string | null>(null);

  protected readonly todayLabel = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  protected readonly collectionRate = computed(() => {
    const m = this.metrics();
    if (!m || m.totalInvoiced <= 0) return 0;
    return Math.min(100, Math.round((m.totalCollected / m.totalInvoiced) * 100));
  });

  protected readonly maxMonthlyValue = computed(() => {
    const m = this.metrics();
    if (!m || m.monthlyRevenue.length === 0) return 0;
    return Math.max(
      ...m.monthlyRevenue.flatMap((p) => [p.invoicedAmount, p.collectedAmount]),
      0,
    );
  });

  constructor() {
    effect(() => {
      const latest = this.notifications.latestEvent();
      if (latest) {
        this.loadMetrics();
      }
    });
  }

  ngOnInit(): void {
    this.loadMetrics();
  }

  protected loadMetrics(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.dashboardService.getMetrics().subscribe({
      next: (res) => {
        this.metrics.set(res);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(extractApiErrorMessage(err));
      },
    });
  }

  protected formatAmount(amount: number, currency: string): string {
    return formatMoney(amount, currency);
  }

  protected formatCompact(amount: number): string {
    if (amount <= 0) return '0';
    return new Intl.NumberFormat('fr-FR', {
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(amount);
  }

  protected totalActiveInvoices(m: DashboardMetrics): number {
    return (
      m.issuedInvoicesCount +
      m.partiallyPaidInvoicesCount +
      m.overdueInvoicesCount +
      m.paidInvoicesCount
    );
  }

  protected daysLate(dueDateIso: string): number {
    const due = new Date(`${dueDateIso}T00:00:00Z`).getTime();
    const now = Date.now();
    return Math.max(1, Math.floor((now - due) / 86_400_000));
  }

  protected barHeightPercent(value: number): number {
    const max = this.maxMonthlyValue();
    if (max <= 0 || value <= 0) return 4;
    return Math.max(8, Math.round((value / max) * 100));
  }

  protected onAnalyzeTreasury(): void {
    if (this.analyzingAi()) return;
    this.analyzingAi.set(true);
    this.aiError.set(null);

    this.dashboardService.analyzeTreasury().subscribe({
      next: (res) => {
        this.aiInsights.set(res);
        this.analyzingAi.set(false);
      },
      error: (err) => {
        this.analyzingAi.set(false);
        this.aiError.set(extractApiErrorMessage(err));
      },
    });
  }

  protected scoreDashOffset(score: number): number {
    const clamped = Math.max(0, Math.min(100, score));
    return 263.9 * (1 - clamped / 100);
  }

  protected scoreStrokeClass(score: number): string {
    if (score >= 75) return 'text-emerald-500';
    if (score >= 45) return 'text-amber-500';
    return 'text-rose-500';
  }

  protected scoreTextClass(score: number): string {
    if (score >= 75) return 'text-emerald-600 dark:text-emerald-400';
    if (score >= 45) return 'text-amber-600 dark:text-amber-400';
    return 'text-rose-600 dark:text-rose-400';
  }

  protected scoreBadgeClass(score: number): string {
    if (score >= 75) {
      return 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-emerald-200 dark:ring-emerald-500/30';
    }
    if (score >= 45) {
      return 'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 ring-amber-200 dark:ring-amber-500/30';
    }
    return 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 ring-rose-200 dark:ring-rose-500/30';
  }

  protected priorityBadgeClass(priority: string): string {
    switch (priority) {
      case 'High':
        return 'bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300';
      case 'Medium':
        return 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300';
      default:
        return 'bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-300';
    }
  }

  protected priorityLabel(priority: string): string {
    switch (priority) {
      case 'High':
        return 'Priorité haute';
      case 'Medium':
        return 'Priorité moyenne';
      default:
        return 'Recommandé';
    }
  }
}
