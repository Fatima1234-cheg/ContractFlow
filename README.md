# ContractFlow — Plateforme de Gestion du Cycle de Vie des Contrats (CLM)

**ContractFlow** est une application web Full Stack moderne (**Angular + ASP.NET Core 8 + MySQL 8**) permettant aux entreprises de centraliser, suivre, valider et analyser l'ensemble de leurs contrats tout au long de leur cycle de vie.

## Fonctionnalités principales

- **Authentification & RBAC** : JWT, 4 rôles (`Admin`, `Manager`, `Gestionnaire`, `Lecteur`), protection des routes Angular et des endpoints API.
- **Gestion des Tiers** : Clients, fournisseurs et partenaires avec ICE, fiche détaillée, contrats liés et désactivation sécurisée.
- **Gestion Complète des Contrats** : Création, référence auto-générée (`CTR-YYYY-NNN`), édition, duplication, renouvellement, avenants, archivage.
- **Workflow de Validation** : `Brouillon → En attente → Approuvé / Rejeté (motif obligatoire) → Signé → Archivé`.
- **Gestion Documentaire & Versions** : Upload PDF/DOCX sécurisé, prévisualisation PDF intégrée, téléchargement, historique et comparaison des versions.
- **Alertes Automatisées** : `BackgroundService` .NET surveillant les échéances (30, 15, 7 et 0 jours) + Calendrier des échéances + Notifications in-app.
- **Traçabilité (Audit Trail)** : Journalisation complète des actions et changements de statut.
- **Dashboard Analytique** : KPI en temps réel, graphiques interactifs Chart.js, filtres multi-critères et export CSV/PDF.

## Structure du dépôt

```text
ContractFlow/
├── docs/                     # Cahier des charges, UML (Mermaid), Modélisation MySQL
├── database/                 # Script SQL MySQL (DDL + données de référence)
├── backend/                  # Solution ASP.NET Core 8 en 4 couches (Domain, Application, Infrastructure, API, Tests)
├── frontend/                 # Application Angular (Standalone + Angular Material + Chart.js)
└── docker-compose.yml        # Orchestration MySQL + ASP.NET Core API + Angular Nginx
```

## Documentation

- [Cahier des Charges Fonctionnel et Technique](docs/CAHIER_DES_CHARGES.md)
- [Diagrammes UML](docs/UML.md)
- [Modélisation Base de Données MySQL](docs/DATABASE_MYSQL.md)
