import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/register/register.component').then((m) => m.RegisterComponent),
  },
  {
    path: 'app',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./layout/main-layout/main-layout.component').then((m) => m.MainLayoutComponent),
    children: [
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/dashboard-page.component').then(
            (m) => m.DashboardPageComponent,
          ),
      },
      {
        path: 'clients',
        loadComponent: () =>
          import('./features/clients/clients-page.component').then((m) => m.ClientsPageComponent),
      },
      {
        path: 'catalog',
        loadComponent: () =>
          import('./features/catalog/catalog-page.component').then((m) => m.CatalogPageComponent),
      },
      {
        path: 'quotes',
        loadComponent: () =>
          import('./shared/components/coming-soon-page.component').then(
            (m) => m.ComingSoonPageComponent,
          ),
        data: {
          title: 'Module Devis (Bloc 2 du Sprint 4)',
          description:
            'L’éditeur multi-lignes de devis, l’envoi e-mail PDF et la conversion en facture en 1 clic arrivent au Bloc 2.',
        },
      },
      {
        path: 'invoices',
        loadComponent: () =>
          import('./shared/components/coming-soon-page.component').then(
            (m) => m.ComingSoonPageComponent,
          ),
        data: {
          title: 'Module Factures & Paiements (Bloc 2 du Sprint 4)',
          description:
            'L’émission avec verrouillage comptable, les paiements partiels et le téléchargement PDF arrivent au Bloc 2.',
        },
      },
      {
        path: 'reminders',
        loadComponent: () =>
          import('./shared/components/coming-soon-page.component').then(
            (m) => m.ComingSoonPageComponent,
          ),
        data: {
          title: 'Module Relances IA (Bloc 3 du Sprint 4)',
          description:
            'La détection des impayés, l’édition et l’envoi des relances graduées (J+3 / J+15 / J+30) arrivent au Bloc 3.',
        },
      },
      {
        path: 'settings',
        loadComponent: () =>
          import('./shared/components/coming-soon-page.component').then(
            (m) => m.ComingSoonPageComponent,
          ),
        data: {
          title: 'Paramètres Entreprise, Équipe & Audit (Bloc 3 du Sprint 4)',
          description:
            'Le profil fiscal du Tenant, la gestion des rôles et le journal d’audit arrivent au Bloc 3.',
        },
      },
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
    ],
  },
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  { path: '**', redirectTo: 'login' },
];
