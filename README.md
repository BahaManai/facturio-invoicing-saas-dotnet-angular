# Facturio

Plateforme SaaS B2B Multi-Tenant de **Facturation, Devis & Relances Clients** construite avec **ASP.NET Core (.NET 10)** en **Clean Architecture**, **Angular 21** et **PostgreSQL**.

## Architecture du dépôt

```text
Facturio/
├── backend/                  # Solution .NET 10 (Domain, Application, Infrastructure, Api + Tests xUnit)
├── frontend/                 # Application SPA Angular 21 (Standalone)
└── docker-compose.yml        # PostgreSQL 17 (port 5433) + Mailpit (SMTP 1025 / UI 8025)
```

## Démarrage rapide (développement local)

### 1. Infrastructure Docker (PostgreSQL + Mailpit)
```powershell
docker compose up -d
```
- **PostgreSQL 17** : `localhost:5433` (base `facturio_dev`)
- **Mailpit Web UI** (prévisualisation des e-mails locaux) : `http://localhost:8025`

### 2. Backend (.NET 10)
```powershell
dotnet build backend/Facturio.sln
dotnet test backend/Facturio.sln
dotnet run --project backend/src/Facturio.Api
```
- API : `http://localhost:5080` (`/health`, `/api/ping`)

### 3. Frontend (Angular 21)
```powershell
cd frontend
npm install
npm start
```
- Application web : `http://localhost:4200`
