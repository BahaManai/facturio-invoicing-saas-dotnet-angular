import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import {
  BellRing,
  Building2,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  LogOut,
  LucideAngularModule,
  Menu,
  Package,
  Receipt,
  Settings,
  ShieldCheck,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-angular';
import { AuthService } from '../../core/auth/auth.service';
import { NotificationsService } from '../../core/services/notifications.service';

@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, LucideAngularModule],
  template: `
    <div class="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      <!-- Top mobile bar -->
      <header class="md:hidden h-14 px-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
        <div class="flex items-center gap-2">
          <div class="h-7 w-7 rounded-lg bg-indigo-500 text-white flex items-center justify-center">
            <lucide-icon [img]="FileTextIcon" class="w-4 h-4" />
          </div>
          <span class="font-bold tracking-tight">Facturio</span>
        </div>
        <button
          type="button"
          (click)="mobileMenuOpen.set(!mobileMenuOpen())"
          class="rounded-lg p-2 text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
          aria-label="Ouvrir le menu"
        >
          <lucide-icon [img]="mobileMenuOpen() ? XIcon : MenuIcon" class="w-5 h-5" />
        </button>
      </header>

      <!-- Sidebar -->
      <aside
        class="w-full md:w-64 bg-slate-900 text-slate-100 flex-col shrink-0 md:flex md:min-h-screen"
        [class.flex]="mobileMenuOpen()"
        [class.hidden]="!mobileMenuOpen()"
      >
        <div class="hidden md:flex h-16 px-5 items-center justify-between border-b border-slate-800">
          <a routerLink="/app/dashboard" class="flex items-center gap-2.5">
            <div class="h-8 w-8 rounded-lg bg-indigo-500 text-white flex items-center justify-center shadow-sm">
              <lucide-icon [img]="FileTextIcon" class="w-4 h-4" />
            </div>
            <span class="text-lg font-bold tracking-tight text-white">Facturio</span>
          </a>
          <span
            [title]="notifications.connected() ? 'Notifications SignalR actives' : 'SignalR déconnecté'"
            class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium"
            [class]="
              notifications.connected()
                ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
                : 'bg-slate-800 text-slate-400 ring-1 ring-slate-700'
            "
          >
            <lucide-icon [img]="notifications.connected() ? WifiIcon : WifiOffIcon" class="w-3 h-3" />
            <span>{{ notifications.connected() ? 'Live' : 'Off' }}</span>
          </span>
        </div>

        <div class="px-4 py-4 border-b border-slate-800/80">
          <div class="rounded-xl bg-slate-800/70 p-3">
            <div class="flex items-center gap-2 text-xs text-slate-400">
              <lucide-icon [img]="Building2Icon" class="w-3.5 h-3.5 text-indigo-400" />
              <span>Espace Entreprise</span>
            </div>
            <p class="mt-1 font-semibold text-sm text-white truncate">
              {{ authService.tenant()?.name ?? '—' }}
            </p>
            <p class="mt-0.5 text-xs text-slate-400">
              {{ authService.tenant()?.defaultCurrency ?? 'TND' }} · TVA {{ authService.tenant()?.defaultVatRate ?? 19 }}%
            </p>
          </div>
        </div>

        <nav class="flex-1 px-3 py-4 space-y-1">
          @for (item of navItems; track item.path) {
            <a
              [routerLink]="item.path"
              routerLinkActive="bg-indigo-600 text-white shadow-sm"
              (click)="mobileMenuOpen.set(false)"
              class="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
            >
              <lucide-icon [img]="item.icon" class="w-4 h-4 shrink-0" />
              <span>{{ item.label }}</span>
            </a>
          }
        </nav>

        <div class="p-4 border-t border-slate-800 space-y-3">
          <div class="flex items-center justify-between gap-2">
            <div class="min-w-0">
              <p class="text-sm font-medium text-white truncate">
                {{ authService.user()?.fullName }}
              </p>
              <div class="mt-0.5 inline-flex items-center gap-1 text-xs text-indigo-300">
                <lucide-icon [img]="ShieldCheckIcon" class="w-3.5 h-3.5" />
                <span>{{ authService.user()?.role }}</span>
              </div>
            </div>
            <button
              type="button"
              (click)="onLogout()"
              title="Se déconnecter"
              class="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
            >
              <lucide-icon [img]="LogOutIcon" class="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      <!-- Main content -->
      <main class="flex-1 min-w-0 p-5 sm:p-6 lg:p-8">
        <router-outlet />
      </main>

      <!-- Floating SignalR real-time toasts -->
      @if (notifications.toasts().length > 0) {
        <div
          class="fixed top-4 right-4 z-50 w-full max-w-sm space-y-2.5 pointer-events-none"
          aria-live="polite"
        >
          @for (toast of notifications.toasts(); track toast.id) {
            <div
              class="pointer-events-auto rounded-2xl bg-white p-4 shadow-lg ring-1 ring-slate-200 flex items-start gap-3"
            >
              <div
                class="h-8 w-8 rounded-xl flex items-center justify-center shrink-0"
                [class]="toastAccent(toast.type)"
              >
                <lucide-icon [img]="toast.type === 'QuoteAccepted' || toast.type === 'PaymentRecorded' ? CheckCircle2Icon : BellRingIcon" class="w-4 h-4" />
              </div>
              <div class="min-w-0 flex-1">
                <p class="text-sm font-semibold text-slate-900">{{ toast.title }}</p>
                <p class="mt-0.5 text-xs text-slate-600 leading-relaxed">{{ toast.message }}</p>
              </div>
              <button
                type="button"
                (click)="notifications.dismissToast(toast.id)"
                class="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                aria-label="Fermer la notification"
              >
                <lucide-icon [img]="XIcon" class="w-4 h-4" />
              </button>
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

  protected readonly FileTextIcon = FileText;
  protected readonly Building2Icon = Building2;
  protected readonly ShieldCheckIcon = ShieldCheck;
  protected readonly LogOutIcon = LogOut;
  protected readonly WifiIcon = Wifi;
  protected readonly WifiOffIcon = WifiOff;
  protected readonly BellRingIcon = BellRing;
  protected readonly CheckCircle2Icon = CheckCircle2;
  protected readonly MenuIcon = Menu;
  protected readonly XIcon = X;

  protected readonly mobileMenuOpen = signal(false);

  protected readonly navItems = [
    { path: '/app/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { path: '/app/clients', label: 'Clients', icon: Users },
    { path: '/app/catalog', label: 'Catalogue', icon: Package },
    { path: '/app/quotes', label: 'Devis', icon: FileSpreadsheet },
    { path: '/app/invoices', label: 'Factures', icon: Receipt },
    { path: '/app/reminders', label: 'Relances IA', icon: BellRing },
    { path: '/app/settings', label: 'Paramètres', icon: Settings },
  ];

  ngOnInit(): void {
    this.authService.loadMe().subscribe({
      next: () => {
        if (this.authService.isAuthenticated()) {
          this.notifications.connect();
        }
      },
    });
  }

  ngOnDestroy(): void {
    this.notifications.disconnect();
  }

  protected onLogout(): void {
    this.notifications.disconnect();
    this.authService.logout();
  }

  protected toastAccent(type: string): string {
    switch (type) {
      case 'QuoteAccepted':
      case 'PaymentRecorded':
        return 'bg-emerald-50 text-emerald-600';
      case 'QuoteRejected':
      case 'InvoiceOverdue':
        return 'bg-rose-50 text-rose-600';
      default:
        return 'bg-indigo-50 text-indigo-600';
    }
  }
}
