# ContractFlow — Plateforme de Gestion du Cycle de Vie des Contrats (CLM)

**ContractFlow** est une application web Full Stack moderne (**Angular 18 + ASP.NET Core 8 + MySQL 8**) permettant aux entreprises de centraliser, suivre, valider et analyser l'ensemble de leurs contrats tout au long de leur cycle de vie.

## Fonctionnalités principales

- **Authentification & RBAC** : JWT, 4 rôles (`Admin`, `Manager`, `Gestionnaire`, `Lecteur`), protection des routes Angular (`authGuard`, `roleGuard`) et vérification stricte côté ASP.NET Core.
- **Gestion des Tiers** : Clients, fournisseurs et partenaires avec ICE, fiche détaillée, contrats associés et désactivation logique sans perte d'historique.
- **Gestion Complète des Contrats** : Référence auto-générée (`CTR-YYYY-NNN`), création/édition, duplication, renouvellement lié, avenants sur contrats signés, archivage et export CSV.
- **Workflow de Validation** : `Brouillon → En attente → Approuvé / Rejeté (motif obligatoire) → Signé → Archivé` avec réinitialisation automatique si un PDF principal approuvé est remplacé.
- **Gestion Documentaire & Versions** : Upload sécurisé (`multipart/form-data`), prévisualisation PDF intégrée, téléchargement, historique et comparateur de versions.
- **Alertes Automatisées** : `BackgroundService` .NET surveillant les échéances configurables (`30j`, `15j`, `7j`, `0j`) + Calendrier des échéances + Notifications in-app.
- **Traçabilité (Audit Trail)** : Journalisation immuable des actions et changements de statut.
- **Dashboard Analytique** : KPI temps réel, 4 graphiques Chart.js, filtres multi-critères et export PDF/impression.

## Architecture du dépôt

```text
ContractFlow/
├── docs/                     # Cahier des charges, UML (Mermaid), Modélisation MySQL
├── database/                 # Script SQL MySQL (DDL + données de référence)
├── backend/                  # Solution ASP.NET Core 8 en 4 couches + xUnit Tests + Dockerfile
├── frontend/                 # Application Angular 18 Standalone + Material + Chart.js + Nginx
└── docker-compose.yml        # Orchestration MySQL 8 + ASP.NET Core 8 API + Angular Nginx
```

## Démarrage rapide avec Docker Compose

```bash
docker compose up -d --build
```

- **Application Web Angular :** http://localhost:8080
- **API & Swagger :** http://localhost:5000/swagger
- **MySQL 8 :** `localhost:3307` (`contractflow_db`)

## Comptes de démonstration pré-chargés

Mot de passe commun : `ContractFlow@2026`

| Rôle | Email |
| :--- | :--- |
| **Admin** | `admin@contractflow.ma` |
| **Manager** | `manager@contractflow.ma` |
| **Gestionnaire** | `fatima@contractflow.ma` |
| **Lecteur** | `lecteur@contractflow.ma` |

## Documentation

- [Cahier des Charges Fonctionnel et Technique](docs/CAHIER_DES_CHARGES.md)
- [Diagrammes UML](docs/UML.md)
- [Modélisation Base de Données MySQL](docs/DATABASE_MYSQL.md)
