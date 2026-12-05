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
          import('./features/quotes/quotes-list.component').then((m) => m.QuotesListComponent),
      },
      {
        path: 'quotes/new',
        loadComponent: () =>
          import('./features/quotes/quote-editor.component').then((m) => m.QuoteEditorComponent),
      },
      {
        path: 'quotes/:id/edit',
        loadComponent: () =>
          import('./features/quotes/quote-editor.component').then((m) => m.QuoteEditorComponent),
      },
      {
        path: 'quotes/:id',
        loadComponent: () =>
          import('./features/quotes/quote-detail.component').then((m) => m.QuoteDetailComponent),
      },
      {
        path: 'invoices',
        loadComponent: () =>
          import('./features/invoices/invoices-list.component').then(
            (m) => m.InvoicesListComponent,
          ),
      },
      {
        path: 'invoices/new',
        loadComponent: () =>
          import('./features/invoices/invoice-editor.component').then(
            (m) => m.InvoiceEditorComponent,
          ),
      },
      {
        path: 'invoices/:id/edit',
        loadComponent: () =>
          import('./features/invoices/invoice-editor.component').then(
            (m) => m.InvoiceEditorComponent,
          ),
      },
      {
        path: 'invoices/:id',
        loadComponent: () =>
          import('./features/invoices/invoice-detail.component').then(
            (m) => m.InvoiceDetailComponent,
          ),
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
