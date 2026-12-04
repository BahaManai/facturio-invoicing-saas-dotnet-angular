import { Component, OnInit, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import {
  Building2,
  FileText,
  LogOut,
  LucideAngularModule,
  ShieldCheck,
  Users,
} from 'lucide-angular';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, LucideAngularModule],
  template: `
    <div class="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      <aside class="w-full md:w-64 bg-slate-900 text-slate-100 flex flex-col shrink-0">
        <div class="h-16 px-5 flex items-center gap-2.5 border-b border-slate-800">
          <div class="h-8 w-8 rounded-lg bg-indigo-500 text-white flex items-center justify-center">
            <lucide-icon [img]="FileTextIcon" class="w-4 h-4" />
          </div>
          <span class="text-lg font-bold tracking-tight">Facturio</span>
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
              {{ authService.tenant()?.defaultCurrency }} · TVA {{ authService.tenant()?.defaultVatRate }}%
            </p>
          </div>
        </div>

        <nav class="flex-1 px-3 py-4 space-y-1">
          <a
            routerLink="/app/clients"
            routerLinkActive="bg-indigo-600 text-white"
            class="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
          >
            <lucide-icon [img]="UsersIcon" class="w-4 h-4" />
            <span>Clients</span>
          </a>
        </nav>

        <div class="p-4 border-t border-slate-800">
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
              (click)="authService.logout()"
              title="Se déconnecter"
              class="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
            >
              <lucide-icon [img]="LogOutIcon" class="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      <main class="flex-1 min-w-0 p-6 lg:p-8">
        <router-outlet />
      </main>
    </div>
  `,
})
export class MainLayoutComponent implements OnInit {
  protected readonly authService = inject(AuthService);

  protected readonly FileTextIcon = FileText;
  protected readonly Building2Icon = Building2;
  protected readonly UsersIcon = Users;
  protected readonly ShieldCheckIcon = ShieldCheck;
  protected readonly LogOutIcon = LogOut;

  ngOnInit(): void {
    this.authService.loadMe().subscribe();
  }
}
