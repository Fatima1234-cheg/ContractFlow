# Diagrammes UML — ContractFlow

Ce document présente la conception UML complète de **ContractFlow** (cas d'utilisation, classes métier, séquences clés et cycle de vie d'un contrat).

---

## 1. Diagramme de Cas d'Utilisation

```mermaid
flowchart LR
    Admin(["Administrateur"])
    Manager(["Responsable / Manager"])
    Gestionnaire(["Gestionnaire de Contrats"])
    Lecteur(["Lecteur / Collaborateur"])

    subgraph ContractFlow["Système ContractFlow"]
        UC1["S'authentifier / Gérer profil"]
        UC2["Gérer utilisateurs & rôles"]
        UC3["Configurer types & seuils d'alerte"]
        UC4["Consulter journal d'audit global"]
        UC5["Gérer les tiers (Clients/Fournisseurs/Partenaires)"]
        UC6["Créer / Modifier / Dupliquer / Renouveler contrat"]
        UC7["Gérer documents & versions (PDF)"]
        UC8["Soumettre contrat en validation"]
        UC9["Approuver / Rejeter contrat"]
        UC10["Déposer version signée & Avenants"]
        UC11["Archiver un contrat"]
        UC12["Consulter contrats & Dashboard"]
        UC13["Suivre échéances & Notifications"]
    end

    Admin --> UC1
    Admin --> UC2
    Admin --> UC3
    Admin --> UC4
    Admin --> UC12

    Manager --> UC1
    Manager --> UC9
    Manager --> UC12
    Manager --> UC13

    Gestionnaire --> UC1
    Gestionnaire --> UC5
    Gestionnaire --> UC6
    Gestionnaire --> UC7
    Gestionnaire --> UC8
    Gestionnaire --> UC10
    Gestionnaire --> UC11
    Gestionnaire --> UC12
    Gestionnaire --> UC13

    Lecteur --> UC1
    Lecteur --> UC12
    Lecteur --> UC13
```

---

## 2. Diagramme de Classes (Domaine)

```mermaid
classDiagram
    class Role {
        +int Id
        +string Name
        +string Description
    }

    class User {
        +int Id
        +string FullName
        +string Email
        +string PasswordHash
        +int RoleId
        +bool IsActive
        +DateTime CreatedAt
    }

    class ThirdParty {
        +int Id
        +string Name
        +ThirdPartyType Type
        +string ICE
        +string Address
        +string Email
        +string Phone
        +string PrimaryContact
        +bool IsActive
        +DateTime CreatedAt
    }

    class ContractType {
        +int Id
        +string Name
        +string Description
        +bool IsActive
    }

    class Contract {
        +int Id
        +string Reference
        +string Title
        +int ContractTypeId
        +int ThirdPartyId
        +int OwnerId
        +int? ParentContractId
        +DateTime StartDate
        +DateTime EndDate
        +decimal Amount
        +string Currency
        +string Description
        +ContractStatus Status
        +int CurrentVersion
        +DateTime CreatedAt
        +DateTime UpdatedAt
    }

    class ContractVersion {
        +int Id
        +int ContractId
        +int VersionNumber
        +string Title
        +decimal Amount
        +DateTime StartDate
        +DateTime EndDate
        +string SnapshotSummary
        +int CreatedById
        +DateTime CreatedAt
    }

    class ContractDocument {
        +int Id
        +int ContractId
        +string FileName
        +string StoredFileName
        +string MimeType
        +long SizeBytes
        +DocumentType DocumentType
        +int UploadedById
        +DateTime UploadedAt
    }

    class ApprovalHistory {
        +int Id
        +int ContractId
        +int UserId
        +ApprovalDecision Decision
        +string Comment
        +DateTime CreatedAt
    }

    class ContractComment {
        +int Id
        +int ContractId
        +int UserId
        +string Content
        +DateTime CreatedAt
    }

    class ContractAmendment {
        +int Id
        +int ContractId
        +string Reference
        +string Title
        +string Description
        +decimal? NewAmount
        +DateTime? NewEndDate
        +int CreatedById
        +DateTime CreatedAt
    }

    class Notification {
        +int Id
        +int UserId
        +int? ContractId
        +string Title
        +string Message
        +string AlertType
        +int? ThresholdDays
        +bool IsRead
        +DateTime CreatedAt
    }

    class AuditLog {
        +int Id
        +int? UserId
        +string Action
        +string EntityName
        +int EntityId
        +string OldValue
        +string NewValue
        +string Comment
        +DateTime CreatedAt
    }

    Role "1" --> "0..*" User
    ThirdParty "1" --> "0..*" Contract
    ContractType "1" --> "0..*" Contract
    User "1" --> "0..*" Contract : owns
    Contract "0..1" <-- "0..*" Contract : renewedFrom
    Contract "1" *-- "1..*" ContractVersion
    Contract "1" *-- "0..*" ContractDocument
    Contract "1" *-- "0..*" ApprovalHistory
    Contract "1" *-- "0..*" ContractComment
    Contract "1" *-- "0..*" ContractAmendment
    User "1" --> "0..*" Notification
    User "1" --> "0..*" AuditLog
```

---

## 3. Diagramme d'États — Cycle de Vie d'un Contrat

```mermaid
stateDiagram-v2
    [*] --> Draft : Création / Duplication / Renouvellement
    Draft --> PendingApproval : Soumettre en validation
    PendingApproval --> Approved : Approbation (Manager/Admin)
    PendingApproval --> Rejected : Rejet avec motif obligatoire
    Rejected --> Draft : Retour en édition / Correction
    Rejected --> PendingApproval : Re-soumission directe
    Approved --> Draft : Modification majeure (revalidation requise)
    Approved --> Signed : Dépôt de la version signée
    Signed --> Archived : Clôture / Archivage
    Approved --> Archived : Archivage
    Draft --> Archived : Annulation / Archivage
    Archived --> [*]
```

> **Note :** L'état *Expiré* (`EndDate < Aujourd'hui`) et *Expirant bientôt* (`0 <= EndDate - Aujourd'hui <= 30 jours`) sont calculés dynamiquement sans écraser le statut de validation (`Signed`, `Approved`, etc.).

---

## 4. Diagrammes de Séquence

### 4.1 Authentification JWT
```mermaid
sequenceDiagram
    actor U as Utilisateur
    participant UI as Angular SPA
    participant API as AuthController (.NET)
    participant DB as MySQL

    U->>UI: Saisit email & mot de passe
    UI->>API: POST /api/auth/login
    API->>DB: Vérifie User & Role (IsActive = true)
    DB-->>API: Utilisateur valide
    API->>API: Vérifie BCrypt PasswordHash & génère JWT
    API-->>UI: 200 OK { token, user }
    UI->>UI: Stocke JWT & redirige vers /dashboard
```

### 4.2 Workflow de Validation & Dépôt Signé
```mermaid
sequenceDiagram
    actor G as Gestionnaire
    actor M as Manager
    participant API as ContractsController
    participant DB as MySQL

    G->>API: POST /api/contracts/{id}/submit
    API->>DB: Status = PendingApproval + AuditLog + Notifications Managers
    API-->>G: 200 OK
    M->>API: POST /api/contracts/{id}/approve (ou /reject + motif)
    API->>DB: Enregistre ApprovalHistory + MAJ Status + AuditLog + Notification Gestionnaire
    API-->>M: 200 OK
    G->>API: POST /api/contracts/{id}/sign (fichier PDF signé)
    API->>DB: Enregistre ContractDocument(Signed) + Status = Signed + AuditLog
    API-->>G: 200 OK
```

### 4.3 Surveillance Automatisée des Échéances (BackgroundService)
```mermaid
sequenceDiagram
    participant BG as ExpirationMonitorService
    participant DB as MySQL

    loop Toutes les heures (ou au démarrage)
        BG->>DB: Lit AlertSettings actifs (30, 15, 7, 0 jours)
        BG->>DB: Récupère contrats actifs/signés non archivés
        BG->>BG: Calcule jours restants = EndDate - UtcToday
        alt Seuil atteint & alerte non encore générée
            BG->>DB: Insère Notification(UserId, ContractId, ThresholdDays)
            BG->>DB: Insère AuditLog(ExpirationAlertGenerated)
        end
    end
```
