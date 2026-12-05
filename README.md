# Facturio — Plateforme SaaS B2B Multi-Tenant de Facturation, Devis & Relances Clients

Application SaaS complète construite 100 % from scratch avec **ASP.NET Core (.NET 10)** en **Clean Architecture + CQRS**, **Angular 21 (Standalone + Signals + Tailwind CSS v4)**, **PostgreSQL 17**, **QuestPDF**, **MailKit / Mailpit**, **SignalR** temps réel et un service de **Relances graduées / IA hybride**.

---

## Architecture du dépôt

```text
Facturio/
├── backend/
│   ├── Facturio.sln
│   ├── Dockerfile                     # Multi-stage .NET 10 SDK -> ASP.NET Core 10 Runtime
│   ├── src/
│   │   ├── Facturio.Domain/           # Entités métier, calculs HT/TVA/TTC, machines à états
│   │   ├── Facturio.Application/      # CQRS MediatR, FluentValidation, DTOs & interfaces
│   │   ├── Facturio.Infrastructure/   # EF Core 10 + Npgsql, Multi-Tenant Filters, QuestPDF, MailKit, IA, Background Jobs, DemoDataSeeder
│   │   └── Facturio.Api/              # 12 Contrôleurs REST, Hub SignalR, Scalar OpenAPI, ProblemDetails RFC 9457
│   └── tests/
│       ├── Facturio.Domain.Tests/     # Tests unitaires métier xUnit
│       └── Facturio.Application.Tests/# Tests intégration SQLite in-memory (Multi-Tenant, Facturation, PDF, Relances, Portail, Seeder)
├── frontend/
│   ├── Dockerfile                     # Multi-stage Node 22 Angular 21 -> Nginx Reverse Proxy
│   ├── nginx.conf                     # SPA fallback + proxy /api/ et /hubs/ (WebSocket)
│   └── src/app/                       # Dashboard KPI, Clients, Catalogue, Devis, Factures & Paiements, Relances IA, Paramètres, Portail Public
├── docker-compose.yml                 # Mode Dev léger : PostgreSQL 17 (5434) + Mailpit (1025 / 8025)
└── docker-compose.full.yml            # Mode Full-Stack : PostgreSQL + Mailpit + API .NET 10 + SPA Angular/Nginx
```

---

## Fonctionnalités clés

- **Multi-Tenant natif (Fail-Closed)** : isolation stricte par `TenantId` via EF Core Global Query Filters + contrôle de rôles RBAC (`TenantAdmin` / `Staff`) + JWT Access/Refresh Token avec rotation + Soft Delete + Journal d'Audit.
- **Cycle commercial complet** : Clients → Catalogue Produits/Services → Devis multi-lignes (HT/Remises/TVA ventilée/TTC en temps réel) → Envoi e-mail + PDF → Acceptation/Refus sur le Portail Public → Conversion en facture en 1 clic.
- **Conformité & Encaissements** : Numérotation séquentielle atomique (`DEV-YYYY-NNNN`, `FAC-YYYY-NNNN`), verrouillage comptable (`LockedAt`), timbre fiscal configurable, paiements partiels/totaux protégés contre la concurrence (`xmin`), génération PDF vectorielle **QuestPDF**.
- **Relances impayés graduées + IA hybride** : Détection automatique via `BackgroundService` (et déclenchement manuel admin), niveaux `J+3` (Amiable), `J+15` (Formelle), `J+30` (Mise en demeure), validation & édition humaine avant envoi MailKit + PDF joint.
- **Portail Client Public & SignalR Temps Réel** : Pages marque blanche `/portal/quotes/:token` et `/portal/invoices/:token` sans compte client ; l'acceptation d'un devis déclenche instantanément un toast **SignalR** et actualise le Dashboard KPI de la PME.

---

## Comptes de démonstration pré-chargés (2 Tenants isolés)

Au démarrage en mode `Development` (ou via `docker-compose.full.yml`), `DemoDataSeeder` initialise automatiquement deux entreprises totalement étanches (idempotent) :

| Entreprise (Tenant) | Devise / TVA | Rôle | E-mail | Mot de passe |
|---|---|---|---|---|
| **Atlas Digital SARL** | `TND` · TVA `19 %` · Timbre `1.000` | `TenantAdmin` | `admin@atlas-digital.tn` | `Facturio2026` |
| **Atlas Digital SARL** | `TND` · TVA `19 %` | `Staff` | `staff@atlas-digital.tn` | `Facturio2026` |
| **Nova Conseil SAS** | `EUR` · TVA `20 %` | `TenantAdmin` | `admin@nova-conseil.fr` | `Facturio2026` |

- Lien **Portail Public Devis** prêt à tester immédiatement (Atlas Digital) : `http://localhost:4200/portal/quotes/demo-atlas-quote-0002`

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
   - API : `http://localhost:5080`
   - Documentation interactive **Scalar OpenAPI** : `http://localhost:5080/scalar/v1`
   - **Mailpit Web UI** (boîte e-mails sortants) : `http://localhost:8025`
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

---

## Tests & Validation

```powershell
# Backend (.NET 10 + xUnit)
dotnet build backend/Facturio.sln
dotnet test backend/Facturio.sln

# Frontend (Angular 21 + Vitest)
npm --prefix frontend run build
npm --prefix frontend test -- --watch=false
```
