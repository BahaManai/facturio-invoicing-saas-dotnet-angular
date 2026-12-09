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
    path: 'portal/quotes/:token',
    loadComponent: () =>
      import('./features/public-portal/public-quote-page.component').then(
        (m) => m.PublicQuotePageComponent,
      ),
  },
  {
    path: 'portal/invoices/:token',
    loadComponent: () =>
      import('./features/public-portal/public-invoice-page.component').then(
        (m) => m.PublicInvoicePageComponent,
      ),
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
          import('./features/reminders/reminders-page.component').then(
            (m) => m.RemindersPageComponent,
          ),
      },
      {
        path: 'accounting',
        loadComponent: () =>
          import('./features/accounting/accounting-page.component').then(
            (m) => m.AccountingPageComponent,
          ),
      },
      {
        path: 'settings',
        loadComponent: () =>
          import('./features/settings/settings-page.component').then(
            (m) => m.SettingsPageComponent,
          ),
      },
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
    ],
  },
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  { path: '**', redirectTo: 'login' },
];
