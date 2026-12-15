# Modélisation Base de Données MySQL — ContractFlow

**SGBD :** MySQL 8.0 (Moteur `InnoDB`, encodage `utf8mb4_unicode_ci`)  
**ORM Backend :** Entity Framework Core 8 + `Pomelo.EntityFrameworkCore.MySql`

---

## 1. Modèle Conceptuel & Logique (MLD)

Le schéma relationnel de **ContractFlow** s'articule autour de **12 tables normalisées** :

1. **`Roles`** (`Id`, `Name`, `Description`) — Référentiel des 4 rôles (`Admin`, `Manager`, `Gestionnaire`, `Lecteur`).
2. **`Users`** (`Id`, `FullName`, `Email` [UNIQUE], `PasswordHash`, `RoleId` [FK], `Department`, `IsActive`, `CreatedAt`) — Comptes utilisateurs.
3. **`ContractTypes`** (`Id`, `Name` [UNIQUE], `Description`, `IsActive`) — Catégories contractuelles (Prestation, Maintenance, Commercial, Travail, Partenariat, Location).
4. **`ThirdParties`** (`Id`, `Name`, `Type`, `ICE` [UNIQUE], `Address`, `Email`, `Phone`, `PrimaryContact`, `IsActive`, `CreatedAt`) — Clients, fournisseurs et partenaires.
5. **`Contracts`** (`Id`, `Reference` [UNIQUE], `Title`, `ContractTypeId` [FK], `ThirdPartyId` [FK], `OwnerId` [FK], `ParentContractId` [FK self], `StartDate`, `EndDate`, `Amount`, `Currency`, `Description`, `Status`, `CurrentVersion`, `CreatedAt`, `UpdatedAt`) — Entité centrale.
6. **`ContractVersions`** (`Id`, `ContractId` [FK], `VersionNumber`, `Title`, `Amount`, `StartDate`, `EndDate`, `Description`, `ChangeSummary`, `CreatedById` [FK], `CreatedAt`) — Historique immuable des versions du contrat pour comparaison.
7. **`ContractDocuments`** (`Id`, `ContractId` [FK], `FileName`, `StoredFileName`, `MimeType`, `SizeBytes`, `DocumentType`, `VersionNumber`, `UploadedById` [FK], `UploadedAt`) — Métadonnées des fichiers joints (les binaires sont stockés sur disque).
8. **`ApprovalHistories`** (`Id`, `ContractId` [FK], `UserId` [FK], `Decision`, `Comment`, `CreatedAt`) — Historique des soumissions, approbations et rejets.
9. **`ContractComments`** (`Id`, `ContractId` [FK], `UserId` [FK], `Content`, `CreatedAt`) — Fils de discussion collaboratifs autour d'un contrat.
10. **`ContractAmendments`** (`Id`, `ContractId` [FK], `Reference`, `Title`, `Description`, `NewAmount`, `NewEndDate`, `CreatedById` [FK], `CreatedAt`) — Avenants sur contrats signés.
11. **`Notifications`** (`Id`, `UserId` [FK], `ContractId` [FK], `Title`, `Message`, `AlertType`, `ThresholdDays`, `IsRead`, `CreatedAt`) — Alertes d'échéance et notifications workflow (avec contrainte logique de déduplication par `(ContractId, UserId, ThresholdDays)`).
12. **`AuditLogs`** (`Id`, `UserId` [FK], `Action`, `EntityName`, `EntityId`, `OldValue`, `NewValue`, `Comment`, `CreatedAt`) — Piste d'audit immuable.
13. **`AlertSettings`** (`Id`, `DaysBeforeExpiration` [UNIQUE], `Label`, `IsEnabled`, `NotifyOwner`, `NotifyManagers`) — Paramétrage des délais d'alerte (30, 15, 7, 0 jours).

---

## 2. Contraintes d'Intégrité et Index MySQL

- **Clés étrangères strictes :** `ON DELETE RESTRICT` sur les relations critiques (`ThirdParty → Contracts`, `User → Contracts`, `ContractType → Contracts`) afin d'empêcher toute perte accidentelle d'historique.
- **Suppression en cascade contrôlée :** `ON DELETE CASCADE` uniquement sur les sous-ressources dépendantes si un brouillon est supprimé (`ContractVersions`, `ContractDocuments`, `ContractComments`).
- **Index de performance :**
  - `IX_Contracts_Status_EndDate` pour les requêtes du `BackgroundService` et du tableau de bord.
  - `IX_Contracts_Reference` (UNIQUE) et `IX_ThirdParties_ICE` (UNIQUE).
  - `IX_Notifications_UserId_IsRead` pour l'affichage instantané des notifications non lues.
  - `IX_AuditLogs_EntityName_EntityId_CreatedAt` pour la chronologie d'audit d'un contrat.

Le script SQL complet est disponible dans [`database/schema.sql`](../database/schema.sql).
