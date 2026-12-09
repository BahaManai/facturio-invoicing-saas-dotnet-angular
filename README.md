# Facturio — Plateforme SaaS B2B Multi-Tenant de Facturation, Devis & Relances Clients

Application SaaS complète conçue 100 % *from scratch* avec **ASP.NET Core (.NET 10)** en **Clean Architecture + CQRS**, **Angular 21 (Standalone + Signals + Tailwind CSS v4)** au design **Modern FinTech**, **PostgreSQL 17**, **QuestPDF**, **MailKit / Mailpit**, **SignalR** temps réel et un moteur de **Relances graduées / IA hybride**.

---

## Stack technique

| Couche | Technologies & Bibliothèques |
|---|---|
| **Backend API** | `.NET 10`, ASP.NET Core Web API (`13` contrôleurs REST + `1` Hub SignalR), `MediatR 12`, `FluentValidation`, `ProblemDetails` RFC 9457, `Scalar.AspNetCore` (`/scalar/v1`) |
| **Données & Multi-Tenant** | `EF Core 10`, `Npgsql` / **PostgreSQL 17** (`13` tables, Global Query Filters fail-closed par `TenantId`, Soft Delete, concurrence optimiste `xmin`, séquences atomiques) |
| **PDF, Comptabilité, E-mail & IA** | **QuestPDF** (devis, factures & **relevés de compte clients PDF** avec logo entreprise), exports **CSV Excel UTF-8 BOM** sécurisés anti-CSV-injection, **MailKit** → **Mailpit**, `BackgroundService` d'impayés, **`HybridAiService`** (relances graduées & **Copilote IA Trésorerie** OpenRouter / Ollama / OpenAI-compatible + fallback déterministe), stockage de logos `ITenantLogoStorage` (*magic bytes*) |
| **Frontend SPA** | **Angular 21** (Standalone Components, Signals, Lazy Chunks), **Tailwind CSS v4** (**Mode Sombre / Clair** natif persisté sans flash), **Lucide Angular**, `@microsoft/signalr`, polices *Plus Jakarta Sans / Inter (`tabular-nums`) / JetBrains Mono* |
| **Tests & Conteneurisation** | **xUnit** (`41` tests Backend SQLite in-memory + Domain), **Vitest** (`13` tests Frontend / `9` suites), Dockerfiles multi-stage (`.NET 10` + `Nginx` SPA/WebSocket proxy) & `docker-compose.full.yml` (volumes PostgreSQL + uploads logos) |

---

## Architecture du dépôt

```text
Facturio/
├── backend/
│   ├── Facturio.sln
│   ├── Dockerfile                     # Multi-stage .NET 10 SDK -> ASP.NET Core 10 Runtime (non-root)
│   ├── src/
│   │   ├── Facturio.Domain/           # 10+ entités métier, calculateur HT/TVA/TTC, machines à états
│   │   ├── Facturio.Application/      # CQRS MediatR, validateurs FluentValidation, DTOs & contrats
│   │   ├── Facturio.Infrastructure/   # EF Core 10, Multi-Tenant Filters, QuestPDF, MailKit, IA, Jobs, LocalTenantLogoStorage, DemoDataSeeder
│   │   └── Facturio.Api/              # 13 Contrôleurs REST, NotificationsHub SignalR, Scalar OpenAPI, GlobalExceptionHandler
│   └── tests/
│       ├── Facturio.Domain.Tests/     # 17 tests unitaires métier (calculs, verrouillage, logo, cycles de vie)
│       └── Facturio.Application.Tests/# 24 tests intégration (Multi-Tenant, Facturation, PDF+Logo, Comptabilité/CSV, Relevé PDF, IA Trésorerie, Relances, Portail, Seeder)
├── frontend/
│   ├── Dockerfile                     # Multi-stage Node 22 Angular 21 -> Nginx Alpine
│   ├── nginx.conf                     # SPA fallback + reverse proxy /api/ et WebSockets /hubs/
│   └── src/app/
│       ├── core/                      # Auth JWT + auto-refresh, ThemeService, ConfirmDialogService, guards, intercepteur, services API & SignalR, validations
│       ├── layout/                    # Shell Midnight Ledger (sidebar + logo entreprise, topbar sticky, toggle Dark/Light, notifications, toasts)
│       ├── shared/components/         # FacturioLogo SVG, ThemeToggle, ConfirmDialog, SlideOverDrawer, LifecycleStepper, AnimatedMoney, StatusBadge
│       └── features/                  # Auth Split-Screen, Dashboard KPI + Copilote IA, Clients, Catalogue, Devis, Factures & Paiements, Relances IA, Comptabilité & TVA, Paramètres, Portail Public
├── docker-compose.yml                 # Mode Dev léger : PostgreSQL 17 (port 5434) + Mailpit (1025 / 8025)
└── docker-compose.full.yml            # Mode Full-Stack 4 services : PostgreSQL + Mailpit + API .NET 10 + Web Nginx
```

---

## Fonctionnalités clés

- **Multi-Tenant natif (Fail-Closed) & RBAC** : isolation stricte par `TenantId` via EF Core Global Query Filters, rôles `TenantAdmin` et `Staff`, JWT Access + Refresh Token avec rotation, Soft Delete et Journal d'Audit en **Timeline visuelle**.
- **Design System « Modern FinTech », Mode Sombre / Clair & UX Temps Réel** : authentification **Split-Screen**, sidebar **Midnight Ledger** + **topbar translucide sticky** (`+ Nouveau`, toggle **Soleil/Lune** persisté sans flash, centre de notifications), recherche temps réel (`debounce 300ms` + `switchMap`), modales de confirmation **`ConfirmDialog`**, **Slide-Over Drawers** plein écran (Clients, Catalogue, Équipe), validations client inline symétriques à FluentValidation, compteurs KPI animés (`tabular-nums`), graphique 6 mois et **Skeleton Shimmer**.
- **Logo Entreprise Multi-Tenant (Marque Blanche & PDF)** : upload sécurisé en glisser-déposer (`PNG`, `JPEG`, `WebP` `<= 2 Mo` vérifiés par *magic bytes* côté serveur) dans **Paramètres**, diffusé instantanément dans la **Sidebar**, l'**Aperçu En-tête PDF**, le **Portail Client Public** et intégré automatiquement dans l'en-tête des **devis et factures PDF QuestPDF**.
- **Cycle commercial complet** : Clients (avatars initiales) → Catalogue Produits/Services (toggle actif/inactif) → **Devis multi-lignes** avec **récapitulatif financier sticky** (HT, remises %, TVA ventilée par taux, TTC en temps réel) et **Stepper visuel de cycle de vie** → envoi PDF par e-mail → signature sur le Portail Client → **conversion en facture en 1 clic**.
- **Conformité comptable & Encaissements** : numérotation séquentielle atomique (`DEV-YYYY-NNNN`, `FAC-YYYY-NNNN`), **verrouillage comptable (`LockedAt`)**, timbre fiscal configurable (`TND`/`EUR`/`USD`), paiements partiels et totaux protégés par `xmin` avec jauge d'encaissement animée, PDF vectoriels **QuestPDF**.
- **Relances impayés graduées + IA hybride** : détection automatique via `BackgroundService` + scan manuel `TenantAdmin`, cartes **style aperçu e-mail** avec **barre d'escalade visuelle** (`J+3 Amiable → J+15 Formelle → J+30 Mise en demeure`), puce pièce jointe PDF et validation/édition humaine avant envoi **MailKit**.
- **Copilote IA Trésorerie sur le Dashboard** : diagnostic CFO à la demande (`/app/dashboard`) calculant un **score de santé financière (`/100`)** avec jauge circulaire SVG, **3 constats chiffrés** et **3 actions prioritaires cliquables** (propulsé par `HybridAiService` OpenRouter / Ollama / OpenAI-compatible avec fallback déterministe et traçabilité Audit).
- **Comptabilité PME, Exports CSV Excel & Relevé Client PDF** : écran dédié **Comptabilité & TVA** (`/app/accounting`) avec filtres de période, **ventilation TVA par taux** + timbre fiscal, **exports CSV UTF-8 BOM** sécurisés anti-CSV-injection (Factures, Paiements, Clients) et **Relevé de Compte Client PDF** (QuestPDF avec logo entreprise et RIB) téléchargeable depuis **Clients** et **Comptabilité**.
- **Portail Client Public Premium & SignalR Temps Réel** : pages marque blanche façon document officiel (`/portal/quotes/:token` et `/portal/invoices/:token`), cachet visuel (`ACCEPTÉ`, `PAYÉE`, `ÉCHUE`), **coche SVG animée** à la signature, bouton **Copier RIB/IBAN** en 1 clic, et **toast temps réel SignalR** avec rafraîchissement instantané côté PME.
- **Paramètres Fiscaux avec Aperçu PDF en direct** : édition du profil fiscal (`MF/SIRET`, devise, TVA, préfixes, timbre, RIB/IBAN, mentions légales) avec prévisualisation instantanée de l'en-tête document.

---

## Comptes de démonstration pré-chargés (2 Tenants isolés)

Au démarrage en mode `Development` (ou via `docker-compose.full.yml`), `DemoDataSeeder` initialise automatiquement de manière **100 % idempotente** deux entreprises totalement étanches (avec boutons de remplissage rapide sur `/login`) :

| Entreprise (Tenant) | Devise / TVA | Rôle | E-mail | Mot de passe |
|---|---|---|---|---|
| **Atlas Digital SARL** | `TND` · TVA `19 %` · Timbre `1.000` | `TenantAdmin` | `admin@atlas-digital.tn` | `Facturio2026` |
| **Atlas Digital SARL** | `TND` · TVA `19 %` | `Staff` | `staff@atlas-digital.tn` | `Facturio2026` |
| **Nova Conseil SAS** | `EUR` · TVA `20 %` | `TenantAdmin` | `admin@nova-conseil.fr` | `Facturio2026` |

- **Portail Client Devis prêt à tester** (Atlas Digital) : `http://localhost:4200/portal/quotes/demo-atlas-quote-0002`
- **Portail Client Facture prêt à tester** (Atlas Digital) : `http://localhost:4200/portal/invoices/demo-atlas-invoice-0002`

---

## Démarrage rapide

### Option A — Développement local (recommandé en dev)

1. **Démarrer PostgreSQL 17 & Mailpit :**
   ```powershell
   docker compose up -d
   ```
2. **Appliquer les migrations et lancer l'API .NET 10 :**
   ```powershell
   dotnet ef database update --project backend/src/Facturio.Infrastructure --startup-project backend/src/Facturio.Api
   dotnet run --project backend/src/Facturio.Api
   ```
   - API : `http://localhost:5080` (`/health`, `/api/ping`)
   - Documentation interactive **Scalar OpenAPI** : `http://localhost:5080/scalar/v1`
   - **Mailpit Web UI** (prévisualisation des e-mails et pièces jointes PDF) : `http://localhost:8025`
3. **Lancer le Frontend Angular 21 :**
   ```powershell
   cd frontend
   npm install
   npm start
   ```
   - Application SaaS : `http://localhost:4200`

### Option B — Déploiement complet en 1 commande (Docker Full-Stack)

```powershell
docker compose -f docker-compose.full.yml up -d --build
```
- **Application Web (Angular + Nginx)** : `http://localhost:4200`
- **API .NET 10** : `http://localhost:5080/health`
- **Mailpit Web UI** : `http://localhost:8025`

### Configuration IA (optionnelle)

Sans aucune configuration supplémentaire, Facturio fonctionne **100 % hors ligne** grâce à ses moteurs de secours déterministes (relances graduées & analyse trésorerie). Pour activer un vrai LLM (badge violet **`Assisté par IA`**) :
- **En développement local (recommandé, hors Git via `dotnet user-secrets`)** — ex. avec **OpenRouter** (modèle gratuit `openrouter/free`) ou **Ollama** :
  ```powershell
  dotnet user-secrets set "Ai:Provider" "OpenAiCompatible" --project backend/src/Facturio.Api
  dotnet user-secrets set "Ai:BaseUrl" "https://openrouter.ai/api" --project backend/src/Facturio.Api
  dotnet user-secrets set "Ai:Model" "openrouter/free" --project backend/src/Facturio.Api
  dotnet user-secrets set "Ai:ApiKey" "VOTRE_CLE_API" --project backend/src/Facturio.Api
  dotnet user-secrets set "Ai:TimeoutSeconds" "60" --project backend/src/Facturio.Api
  ```
- **En production** : fournissez les variables d'environnement `Ai__Provider`, `Ai__BaseUrl`, `Ai__Model`, `Ai__ApiKey` et `Ai__TimeoutSeconds`.

---

## Cartographie rapide des écrans

| Route | Accès | Fonction |
|---|---|---|
| `/login` · `/register` | Public | Authentification Split-Screen JWT, onboarding Tenant & accès démo 2 Tenants |
| `/portal/quotes/:token` · `/portal/invoices/:token` | Public | Portail Client marque blanche (Logo, PDF, signature temps réel SignalR, RIB/IBAN) |
| `/app/dashboard` | Connecté | Tableau de bord KPI animé, **Copilote IA Trésorerie**, graphique 6 mois & impayés |
| `/app/clients` · `/app/catalog` | Connecté | Portefeuille Clients (**Relevé PDF** + **Export CSV**) & Catalogue tarifaire (Slide-Over Drawer) |
| `/app/quotes` · `/app/quotes/new` · `/app/quotes/:id` | Connecté | Devis multi-lignes, résumé sticky, PDF, Portail Client & conversion en facture |
| `/app/invoices` · `/app/invoices/new` · `/app/invoices/:id` | Connecté | Factures verrouillées, **Export CSV**, PDF, e-mail, relance IA & suivi des paiements |
| `/app/reminders` | Connecté | Scan impayés, escalade graduée `J+3/J+15/J+30`, édition & envoi avec PDF |
| `/app/accounting` | Connecté | **Comptabilité & TVA** : ventilation par taux, exports CSV Excel & Relevé Client PDF |
| `/app/settings` | Connecté | Logo entreprise (drag & drop), profil fiscal + aperçu PDF en direct, Équipe RBAC & Timeline Audit |

---

## Tests & Validation

```powershell
# Backend (.NET 10 + xUnit — 41 tests : 17 Domain + 24 Application)
dotnet build backend/Facturio.sln
dotnet test backend/Facturio.sln

# Frontend (Angular 21 + Vitest — 9 fichiers / 13 tests, build 0 warning)
npm --prefix frontend run build
npm --prefix frontend test -- --watch=false
```
