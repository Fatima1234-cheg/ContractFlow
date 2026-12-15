# Cahier des Charges Fonctionnel et Technique — ContractFlow

**Version :** 1.0  
**Projet :** ContractFlow — Plateforme de Gestion du Cycle de Vie des Contrats (CLM)  
**Stack :** Angular (TypeScript, Angular Material, Chart.js) · ASP.NET Core 8 Web API (C#, EF Core, JWT) · MySQL 8.0  

---

## 1. Contexte et Objectifs

### 1.1 Problématique
Dans de nombreuses entreprises, les contrats (travail, commerciaux, prestation de services, fournisseurs, partenariat, location et maintenance) sont dispersés entre dossiers locaux, fichiers Excel, boîtes email et espaces cloud hétérogènes. Cette fragmentation provoque :
- Des difficultés à retrouver rapidement un contrat ou sa version signée.
- L'oubli des échéances critiques et des renouvellements.
- Un manque de visibilité sur les statuts réels (brouillon, en validation, actif, expiré).
- L'absence de traçabilité des approbations et modifications.
- L'impossibilité d'identifier clairement le responsable d'un engagement contractuel.

### 1.2 Solution proposée
**ContractFlow** centralise l'ensemble du cycle de vie contractuel (*Contract Lifecycle Management — CLM*) au sein d'une application web sécurisée, structurée et intuitive, allant de la rédaction initiale jusqu'à l'archivage, en passant par le workflow de validation, la gestion documentaire, le suivi automatique des échéances et le reporting décisionnel.

---

## 2. Acteurs et Matrice des Permissions

| Rôle | Description | Permissions principales |
| :--- | :--- | :--- |
| **Administrateur** (`Admin`) | Pilote la plateforme et la sécurité | Gérer les utilisateurs (créer, modifier rôle, activer/désactiver), gérer les types de contrats et seuils d'alerte, consulter tous les contrats, consulter le journal d'audit complet |
| **Responsable / Manager** (`Manager`) | Supervise et valide les engagements | Consulter les contrats, examiner la file de validation, **approuver** ou **rejeter** (avec motif obligatoire), commenter, suivre les échéances et statistiques |
| **Gestionnaire de contrats** (`ManagerAgent` / `Gestionnaire`) | Opère la gestion quotidienne | Créer/modifier les brouillons, gérer les tiers, téléverser les documents et versions signées, soumettre en validation, dupliquer/renouveler, ajouter des avenants, archiver |
| **Lecteur / Collaborateur** (`Reader`) | Accès consultatif sécurisé | Consulter les contrats autorisés, visualiser dates/statuts, prévisualiser et télécharger les documents autorisés |

> **Exigence de sécurité :** Le masquage UI côté Angular est uniquement ergonomique. Toutes les autorisations sont systématiquement vérifiées côté ASP.NET Core via JWT et `[Authorize(Roles = ...)]`.

---

## 3. Périmètre Fonctionnel Détaillé

### F1 — Authentification et Gestion des Utilisateurs
- Création des comptes par l'Administrateur (avec mot de passe haché).
- Connexion par email et mot de passe via `POST /api/auth/login` générant un **JWT** signé (incluant `sub`, `email`, `fullName`, `role`).
- Gestion du profil personnel et changement de mot de passe (`PUT /api/auth/change-password`).
- Protection des routes Angular (`authGuard`, `roleGuard`) et injection automatique du Bearer Token (`authInterceptor`).

### F2 — Gestion des Tiers Contractuels
- Enregistrement des **Clients**, **Fournisseurs** et **Partenaires** (`Name`, `Type`, `ICE`, `Address`, `Email`, `Phone`, `PrimaryContact`, `IsActive`).
- Recherche multi-critères par nom, ICE ou type, et consultation des contrats associés.
- **Règle d'intégrité :** Un tiers lié à au moins un contrat ne peut jamais être supprimé physiquement ; il est désactivé (`IsActive = false`) pour préserver l'historique contractuel.

### F3 — Création et Gestion des Contrats
- Formulaire structuré : Référence unique (auto-générable au format `CTR-YYYY-NNN`), Intitulé, Type de contrat, Tiers, Date de début, Date de fin, Montant (`>= 0`), Devise (`MAD`, `EUR`, `USD`), Responsable désigné, Description.
- Table interactive avec recherche, filtres (statut, type, tiers, période) et pagination.
- Actions : Détails, Modifier (brouillon/rejeté), Dupliquer, Renouveler (préremplissage avec lien vers l'ancien contrat), Ajouter un avenant, Archiver.

### F4 — Gestion Documentaire et Versions
- Upload sécurisé via `multipart/form-data` (PDF, DOCX, images justificatives ; limite configurable de 10 Mo).
- Stockage structuré sur disque serveur (chemin sécurisé avec GUID) et métadonnées en base **MySQL** (`FileName`, `MimeType`, `SizeBytes`, `DocumentType`, `VersionNumber`, `UploadedBy`, `UploadedAt`).
- Prévisualisation intégrée des PDF, téléchargement sécurisé et suppression contrôlée.
- Conservation de l'historique des versions (`ContractVersions`) avec comparaison des écarts entre deux versions.

### F5 — Workflow de Validation et Cycle de Vie
États gérés :
1. **`Draft` (Brouillon)** : Création et édition libre par le Gestionnaire.
2. **`PendingApproval` (En attente de validation)** : Soumis au Manager ; édition directe bloquée.
3. **`Approved` (Approuvé)** : Validé par un Manager ; prêt pour signature. Si le document principal change, retour automatique en validation.
4. **`Rejected` (Rejeté)** : Refusé avec **motif obligatoire** ; renvoyé au Gestionnaire pour correction et re-soumission.
5. **`Signed` (Signé)** : Dépôt de la version signée ; contrat verrouillé contre les modifications ordinaires (seuls les avenants ou l'archivage sont possibles).
6. **`Archived` (Archivé)** : Clôturé en lecture seule.

> L'état **Expiré** ou **Expirant bientôt** est un indicateur calculé dynamiquement à partir de `EndDate` et de la date courante, sans altérer l'historique de validation.

### F6 — Suivi des Dates et Alertes Automatiques
- `BackgroundService` (.NET `IHostedService`) exécuté périodiquement.
- Calcul des jours restants jusqu'à `EndDate` selon les seuils configurables (**30j, 15j, 7j, 0j**).
- Déduplication stricte (une seule alerte générée par contrat et par palier).
- Notifications in-app (cloche temps réel / polling) + service email prêt pour SMTP.
- Calendrier mensuel des échéances et liste des contrats à renouveler.

### F7 — Historique et Traçabilité (Audit Trail)
- Journalisation immuable de chaque action critique (`Created`, `Updated`, `Submitted`, `Approved`, `Rejected`, `Signed`, `Archived`, `DocumentUploaded`, `DocumentDeleted`, `AmendmentAdded`, `Renewed`, `UserCreated`).
- Enregistrement : Utilisateur, Action, Entité, Ancienne/Nouvelle valeur, Commentaire, Horodatage UTC.

### F8 — Dashboard, Statistiques et Exports
- KPI : Total contrats, Actifs, En attente, Expirant bientôt, Expirés, Montant total engagé.
- Graphiques Chart.js : Répartition par statut, Volume par type, Évolution mensuelle, Montants par catégorie, Échéances sur 6 mois.
- Filtres dynamiques (période, type, tiers, statut) et export CSV / impression PDF.

---

## 4. Règles Métier Critiques

| Règle | Comportement attendu |
| :--- | :--- |
| `EndDate <= StartDate` | Refus de création/modification (`400 Bad Request`) |
| Référence déjà existante | Refus avec message explicite (`409 Conflict`) |
| Montant `< 0` | Refus de validation (`400 Bad Request`) |
| Contrat `PendingApproval` | Modification directe interdite tant qu'il n'est pas rejeté ou retiré |
| Contrat `Signed` ou `Archived` | Modification ordinaire interdite (seul ajout d'avenant sur contrat signé ou archivage autorisé) |
| Rejet sans commentaire | Refus (`400 Bad Request`) — motif obligatoire |
| Tiers lié à des contrats | Suppression physique interdite (désactivation logique uniquement) |
| Fichier invalide ou > 10 Mo | Upload rejeté avant écriture disque |
| Modification du contrat approuvé | Invalidation de l'approbation existante et retour en `Draft` / nouvelle validation requise |

---

## 5. Architecture Technique et Périmètre MVP

- **Backend :** ASP.NET Core 8 Web API en architecture en couches (`Domain`, `Application`, `Infrastructure`, `API`).
- **Base de données :** **MySQL 8.0** via `Pomelo.EntityFrameworkCore.MySql` (schéma relationnel normalisé).
- **Frontend :** Angular Standalone Components + Angular Material + Chart.js + Reactive Forms.
- **Déploiement :** `docker-compose.yml` orchestrant MySQL 8.0, API .NET 8 et Frontend Angular/Nginx.
