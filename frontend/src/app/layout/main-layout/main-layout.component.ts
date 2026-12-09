import { DatePipe } from '@angular/common';
import {
  Component,
  HostListener,
  OnDestroy,
  OnInit,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import {
  Bell,
  BellRing,
  Building2,
  CheckCircle2,
  ChevronDown,
  FileSpreadsheet,
  Landmark,
  LayoutDashboard,
  LogOut,
  LucideAngularModule,
  Menu,
  Package,
  Plus,
  Receipt,
  Settings,
  ShieldCheck,
  Users,
  X,
} from 'lucide-angular';
import { Subscription, filter } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { NotificationsService } from '../../core/services/notifications.service';
import { FacturioLogoComponent } from '../../shared/components/facturio-logo.component';
import { ThemeToggleComponent } from '../../shared/components/theme-toggle.component';

interface NavGroup {
  label: string;
  items: { path: string; label: string; icon: typeof LayoutDashboard }[];
}

@Component({
  selector: 'app-main-layout',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    DatePipe,
    LucideAngularModule,
    FacturioLogoComponent,
    ThemeToggleComponent,
  ],
  template: `
    <div class="min-h-screen bg-[#f6f8fb] dark:bg-[#090d16] flex flex-col md:flex-row transition-colors">
      <!-- Mobile top bar -->
      <header class="md:hidden h-14 px-4 bg-[#0b1120] text-white flex items-center justify-between border-b border-white/10 sticky top-0 z-40">
        <a routerLink="/app/dashboard" (click)="mobileMenuOpen.set(false)">
          <app-facturio-logo size="sm" theme="dark" />
        </a>
        <div class="flex items-center gap-2">
          <app-theme-toggle variant="dark-surface" />
          <span
            class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium"
            [class]="
              notifications.connected()
                ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
                : 'bg-white/5 text-slate-400 ring-1 ring-white/10'
            "
          >
            <span
              class="h-1.5 w-1.5 rounded-full"
              [class]="notifications.connected() ? 'bg-emerald-400' : 'bg-slate-500'"
            ></span>
            <span>{{ notifications.connected() ? 'Live' : 'Off' }}</span>
          </span>
          <button
            type="button"
            (click)="mobileMenuOpen.set(!mobileMenuOpen())"
            class="rounded-lg p-2 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label="Ouvrir le menu"
          >
            <lucide-icon [img]="mobileMenuOpen() ? XIcon : MenuIcon" class="w-5 h-5" />
          </button>
        </div>
      </header>

      <!-- Sidebar: Midnight Ledger -->
      <aside
        class="w-full md:w-64 bg-[#0b1120] bg-[radial-gradient(ellipse_at_top_left,_rgba(99,102,241,0.18),_transparent_55%)] text-slate-100 flex-col shrink-0 md:flex md:sticky md:top-0 md:h-screen border-r border-white/5"
        [class.flex]="mobileMenuOpen()"
        [class.hidden]="!mobileMenuOpen()"
      >
        <!-- Brand & Live indicator -->
        <div class="hidden md:flex h-16 px-5 items-center justify-between border-b border-white/8">
          <a routerLink="/app/dashboard" class="focus:outline-none">
            <app-facturio-logo size="sm" theme="dark" />
          </a>

          <span
            [title]="notifications.connected() ? 'Connexion SignalR temps réel active' : 'SignalR hors ligne'"
            class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wide"
            [class]="
              notifications.connected()
                ? 'bg-emerald-500/12 text-emerald-300 ring-1 ring-emerald-400/25'
                : 'bg-white/5 text-slate-400 ring-1 ring-white/10'
            "
          >
            <span class="relative flex h-2 w-2">
              @if (notifications.connected()) {
                <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60"></span>
              }
              <span
                class="relative inline-flex rounded-full h-2 w-2"
                [class]="notifications.connected() ? 'bg-emerald-400' : 'bg-slate-500'"
              ></span>
            </span>
            <span>{{ notifications.connected() ? 'Live' : 'Off' }}</span>
          </span>
        </div>

        <!-- Active Tenant Card -->
        <div class="px-4 py-4 border-b border-white/8">
          <div class="rounded-xl bg-white/[0.04] p-3 ring-1 ring-white/8">
            <div class="flex items-center justify-between text-[11px] text-slate-400">
              <span class="inline-flex items-center gap-1.5">
                <lucide-icon [img]="Building2Icon" class="w-3.5 h-3.5 text-indigo-400" />
                <span>Espace isolé</span>
              </span>
              <span class="rounded-md bg-indigo-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-200">
                {{ authService.tenant()?.defaultCurrency ?? 'TND' }}
              </span>
            </div>
            <div class="mt-2.5 flex items-center gap-2.5">
              @if (authService.tenant()?.logoUrl && !logoLoadFailed()) {
                <div class="h-10 w-10 rounded-lg bg-white/95 p-1 flex items-center justify-center shrink-0 ring-1 ring-white/20 shadow-xs overflow-hidden">
                  <img
                    [src]="authService.tenant()!.logoUrl!"
                    [alt]="authService.tenant()?.name ?? 'Logo entreprise'"
                    (error)="logoLoadFailed.set(true)"
                    class="max-h-full max-w-full object-contain"
                  />
                </div>
              } @else {
                <div class="h-9 w-9 rounded-lg bg-indigo-500/15 text-indigo-300 ring-1 ring-indigo-400/25 flex items-center justify-center shrink-0">
                  <lucide-icon [img]="Building2Icon" class="w-4 h-4" />
                </div>
              }
              <div class="min-w-0 flex-1">
                <p class="font-display font-semibold text-sm text-white truncate">
                  {{ authService.tenant()?.name ?? '—' }}
                </p>
                <p class="mt-0.5 text-[11px] text-slate-400 money">
                  TVA défaut {{ authService.tenant()?.defaultVatRate ?? 19 }}%
                </p>
              </div>
            </div>
          </div>
        </div>

        <!-- Grouped Navigation -->
        <nav class="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          @for (group of navGroups; track group.label) {
            <div>
              <p class="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                {{ group.label }}
              </p>
              <div class="space-y-0.5">
                @for (item of group.items; track item.path) {
                  <a
                    [routerLink]="item.path"
                    routerLinkActive="bg-indigo-500/15 text-white ring-1 ring-indigo-400/25 shadow-xs [&_.nav-icon]:text-indigo-300 [&_.nav-bar]:opacity-100"
                    (click)="mobileMenuOpen.set(false)"
                    class="group relative flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-slate-300 hover:bg-white/[0.05] hover:text-white transition-all"
                  >
                    <span class="nav-bar opacity-0 absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-indigo-400 transition-opacity"></span>
                    <lucide-icon [img]="item.icon" class="nav-icon w-4 h-4 shrink-0 text-slate-400 group-hover:text-slate-200 transition-colors" />
                    <span>{{ item.label }}</span>
                  </a>
                }
              </div>
            </div>
          }
        </nav>

        <!-- User Footer -->
        <div class="p-4 border-t border-white/8">
          <div class="flex items-center justify-between gap-2.5">
            <div class="flex items-center gap-2.5 min-w-0">
              <div class="h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-500/30 to-blue-500/20 text-indigo-200 ring-1 ring-indigo-400/30 flex items-center justify-center text-xs font-bold shrink-0">
                {{ userInitials() }}
              </div>
              <div class="min-w-0">
                <p class="text-sm font-semibold text-white truncate">
                  {{ authService.user()?.fullName }}
                </p>
                <div class="inline-flex items-center gap-1 text-[11px] text-indigo-300">
                  <lucide-icon [img]="ShieldCheckIcon" class="w-3 h-3" />
                  <span>{{ authService.user()?.role }}</span>
                </div>
              </div>
            </div>
            <button
              type="button"
              (click)="onLogout()"
              title="Se déconnecter"
              class="rounded-xl p-2 text-slate-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            >
              <lucide-icon [img]="LogOutIcon" class="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      <!-- Main Column -->
      <div class="flex-1 min-w-0 flex flex-col">
        <!-- Sticky Translucent Topbar -->
        <header class="hidden md:flex sticky top-0 z-30 h-16 px-6 lg:px-8 items-center justify-between gap-4 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border-b border-slate-200/75 dark:border-slate-800 transition-colors">
          <div class="min-w-0">
            <p class="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">{{ currentSection().title }}</p>
            <p class="text-xs text-slate-500 dark:text-slate-400 truncate">{{ currentSection().subtitle }}</p>
          </div>

          <div class="flex items-center gap-2.5">
            <app-theme-toggle />

            <!-- Quick Create Dropdown -->
            <div class="relative">
              <button
                type="button"
                (click)="toggleQuickMenu($event)"
                class="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 active:scale-[0.98] transition-all cursor-pointer"
              >
                <lucide-icon [img]="PlusIcon" class="w-4 h-4" />
                <span>Nouveau</span>
                <lucide-icon [img]="ChevronDownIcon" class="w-3.5 h-3.5 opacity-80" />
              </button>

              @if (quickMenuOpen()) {
                <div
                  class="absolute right-0 mt-2 w-56 rounded-2xl bg-white dark:bg-slate-900 p-1.5 shadow-xl ring-1 ring-slate-200/90 dark:ring-slate-700/80 animate-fade-up z-40"
                  (click)="$event.stopPropagation()"
                >
                  <a
                    routerLink="/app/quotes/new"
                    (click)="closeMenus()"
                    class="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors"
                  >
                    <lucide-icon [img]="FileSpreadsheetIcon" class="w-4 h-4 text-indigo-500" />
                    <span>Nouveau devis</span>
                  </a>
                  <a
                    routerLink="/app/invoices/new"
                    (click)="closeMenus()"
                    class="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors"
                  >
                    <lucide-icon [img]="ReceiptIcon" class="w-4 h-4 text-emerald-500" />
                    <span>Nouvelle facture</span>
                  </a>
                  <div class="my-1 border-t border-slate-100 dark:border-slate-800"></div>
                  <a
                    routerLink="/app/clients"
                    (click)="closeMenus()"
                    class="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors"
                  >
                    <lucide-icon [img]="UsersIcon" class="w-4 h-4 text-slate-400" />
                    <span>Gérer les clients</span>
                  </a>
                  <a
                    routerLink="/app/catalog"
                    (click)="closeMenus()"
                    class="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors"
                  >
                    <lucide-icon [img]="PackageIcon" class="w-4 h-4 text-slate-400" />
                    <span>Gérer le catalogue</span>
                  </a>
                </div>
              }
            </div>

            <!-- Notifications History Bell -->
            <div class="relative">
              <button
                type="button"
                (click)="toggleNotifMenu($event)"
                title="Centre de notifications temps réel"
                class="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
              >
                <lucide-icon [img]="BellIcon" class="w-4 h-4" />
                @if (notifications.history().length > 0) {
                  <span class="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-indigo-600 px-1 text-[10px] font-bold text-white">
                    {{ notifications.history().length }}
                  </span>
                }
              </button>

              @if (notifMenuOpen()) {
                <div
                  class="absolute right-0 mt-2 w-80 rounded-2xl bg-white dark:bg-slate-900 shadow-xl ring-1 ring-slate-200/90 dark:ring-slate-700/80 overflow-hidden animate-fade-up z-40"
                  (click)="$event.stopPropagation()"
                >
                  <div class="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <span class="text-xs font-bold text-slate-900 dark:text-slate-100">Activité temps réel</span>
                    <span class="text-[11px] font-medium" [class]="notifications.connected() ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'">
                      {{ notifications.connected() ? 'SignalR connecté' : 'Hors ligne' }}
                    </span>
                  </div>
                  @if (notifications.history().length === 0) {
                    <div class="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                      Aucune notification récente sur cette session.
                    </div>
                  } @else {
                    <div class="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                      @for (item of notifications.history(); track item.id) {
                        <div class="px-4 py-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/60">
                          <div class="flex items-center justify-between gap-2">
                            <p class="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">{{ item.title }}</p>
                            <span class="text-[10px] text-slate-400 shrink-0">
                              {{ item.occurredAt | date: 'HH:mm' }}
                            </span>
                          </div>
                          <p class="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">{{ item.message }}</p>
                        </div>
                      }
                    </div>
                  }
                </div>
              }
            </div>
          </div>
        </header>

        <!-- Page Viewport -->
        <main class="flex-1 p-5 sm:p-6 lg:p-8">
          <div class="animate-page-enter">
            <router-outlet />
          </div>
        </main>
      </div>

      <!-- Floating SignalR Real-Time Toasts -->
      @if (notifications.toasts().length > 0) {
        <div
          class="fixed top-4 right-4 z-50 w-full max-w-sm space-y-2.5 pointer-events-none"
          aria-live="polite"
        >
          @for (toast of notifications.toasts(); track toast.id) {
            <div
              class="pointer-events-auto relative overflow-hidden rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md p-4 shadow-xl ring-1 ring-slate-200/90 dark:ring-slate-700/80 animate-slide-in-right"
            >
              <div class="flex items-start gap-3">
                <div
                  class="h-9 w-9 rounded-xl flex items-center justify-center shrink-0"
                  [class]="toastAccent(toast.type)"
                >
                  <lucide-icon
                    [img]="toast.type === 'QuoteAccepted' || toast.type === 'PaymentRecorded' ? CheckCircle2Icon : BellRingIcon"
                    class="w-4 h-4"
                  />
                </div>
                <div class="min-w-0 flex-1">
                  <p class="text-sm font-semibold text-slate-900 dark:text-slate-100">{{ toast.title }}</p>
                  <p class="mt-0.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{{ toast.message }}</p>
                </div>
                <button
                  type="button"
                  (click)="notifications.dismissToast(toast.id)"
                  class="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  aria-label="Fermer la notification"
                >
                  <lucide-icon [img]="XIcon" class="w-4 h-4" />
                </button>
              </div>
              <!-- Countdown progress bar -->
              <div class="absolute bottom-0 left-0 right-0 h-0.5 bg-slate-100 dark:bg-slate-800">
                <div
                  class="h-full animate-toast-progress"
                  [class]="toastBarAccent(toast.type)"
                ></div>
              </div>
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class MainLayoutComponent implements OnInit, OnDestroy {
  protected readonly authService = inject(AuthService);
  protected readonly notifications = inject(NotificationsService);
  private readonly router = inject(Router);

  protected readonly Building2Icon = Building2;
  protected readonly ShieldCheckIcon = ShieldCheck;
  protected readonly LogOutIcon = LogOut;
  protected readonly BellIcon = Bell;
  protected readonly BellRingIcon = BellRing;
  protected readonly CheckCircle2Icon = CheckCircle2;
  protected readonly PlusIcon = Plus;
  protected readonly ChevronDownIcon = ChevronDown;
  protected readonly FileSpreadsheetIcon = FileSpreadsheet;
  protected readonly ReceiptIcon = Receipt;
  protected readonly UsersIcon = Users;
  protected readonly PackageIcon = Package;
  protected readonly MenuIcon = Menu;
  protected readonly XIcon = X;

  protected readonly mobileMenuOpen = signal(false);
  protected readonly quickMenuOpen = signal(false);
  protected readonly notifMenuOpen = signal(false);
  protected readonly logoLoadFailed = signal(false);
  private readonly currentUrl = signal(this.router.url);

  private navSub: Subscription | null = null;

  constructor() {
    effect(() => {
      // Reset fallback error state whenever the tenant logo URL updates
      this.authService.tenant()?.logoUrl;
      this.logoLoadFailed.set(false);
    });
  }

  protected readonly navGroups: NavGroup[] = [
    {
      label: 'Pilotage',
      items: [{ path: '/app/dashboard', label: 'Dashboard', icon: LayoutDashboard }],
    },
    {
      label: 'Commercial',
      items: [
        { path: '/app/clients', label: 'Clients', icon: Users },
        { path: '/app/catalog', label: 'Catalogue', icon: Package },
        { path: '/app/quotes', label: 'Devis', icon: FileSpreadsheet },
      ],
    },
    {
      label: 'Finances & IA',
      items: [
        { path: '/app/invoices', label: 'Factures', icon: Receipt },
        { path: '/app/reminders', label: 'Relances IA', icon: BellRing },
        { path: '/app/accounting', label: 'Comptabilité & TVA', icon: Landmark },
        { path: '/app/settings', label: 'Paramètres', icon: Settings },
      ],
    },
  ];

  protected readonly userInitials = computed(() => {
    const u = this.authService.user();
    if (!u) return 'FA';
    const f = u.firstName?.trim()[0] ?? '';
    const l = u.lastName?.trim()[0] ?? '';
    return (f + l).toUpperCase() || 'U';
  });

  protected readonly currentSection = computed(() => {
    const url = this.currentUrl();
    if (url.startsWith('/app/clients')) {
      return { title: 'Portefeuille Clients', subtitle: 'Gestion des comptes clients et conditions de règlement' };
    }
    if (url.startsWith('/app/catalog')) {
      return { title: 'Catalogue Produits & Services', subtitle: 'Référentiel tarifaire HT et taux de TVA' };
    }
    if (url.startsWith('/app/quotes')) {
      return { title: 'Devis commerciaux', subtitle: 'Propositions multi-lignes, Portail Client et conversion' };
    }
    if (url.startsWith('/app/invoices')) {
      return { title: 'Factures & Encaissements', subtitle: 'Numérotation séquentielle, verrouillage et paiements' };
    }
    if (url.startsWith('/app/reminders')) {
      return { title: 'Relances Impayés & IA', subtitle: 'Détection automatique et validation avant envoi' };
    }
    if (url.startsWith('/app/accounting')) {
      return { title: 'Comptabilité & TVA', subtitle: 'Ventilation fiscale par taux, timbre fiscal et exports Excel CSV' };
    }
    if (url.startsWith('/app/settings')) {
      return { title: 'Paramètres & Administration', subtitle: 'Profil fiscal, équipe RBAC et journal d’audit' };
    }
    return { title: 'Tableau de bord', subtitle: 'Synthèse financière et suivi de trésorerie en temps réel' };
  });

  ngOnInit(): void {
    this.navSub = this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe((ev) => {
        this.currentUrl.set(ev.urlAfterRedirects);
        this.closeMenus();
      });

    this.authService.loadMe().subscribe({
      next: () => {
        if (this.authService.isAuthenticated()) {
          this.notifications.connect();
        }
      },
    });
  }

  ngOnDestroy(): void {
    this.navSub?.unsubscribe();
    this.notifications.disconnect();
  }

  @HostListener('document:click')
  protected onDocumentClick(): void {
    this.closeMenus();
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.closeMenus();
  }

  protected toggleQuickMenu(event: Event): void {
    event.stopPropagation();
    this.notifMenuOpen.set(false);
    this.quickMenuOpen.set(!this.quickMenuOpen());
  }

  protected toggleNotifMenu(event: Event): void {
    event.stopPropagation();
    this.quickMenuOpen.set(false);
    this.notifMenuOpen.set(!this.notifMenuOpen());
  }

  protected closeMenus(): void {
    this.quickMenuOpen.set(false);
    this.notifMenuOpen.set(false);
  }

  protected onLogout(): void {
    this.closeMenus();
    this.notifications.disconnect();
    this.authService.logout();
  }

  protected toastAccent(type: string): string {
    switch (type) {
      case 'QuoteAccepted':
      case 'PaymentRecorded':
        return 'bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/70';
      case 'QuoteRejected':
      case 'InvoiceOverdue':
      case 'Error':
        return 'bg-rose-50 text-rose-600 ring-1 ring-rose-200/70';
      default:
        return 'bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200/70';
    }
  }

  protected toastBarAccent(type: string): string {
    switch (type) {
      case 'QuoteAccepted':
      case 'PaymentRecorded':
        return 'bg-emerald-500';
      case 'QuoteRejected':
      case 'InvoiceOverdue':
      case 'Error':
        return 'bg-rose-500';
      default:
        return 'bg-indigo-500';
    }
  }
}
