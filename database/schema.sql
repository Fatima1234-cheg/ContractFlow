-- ============================================================================
-- ContractFlow - Schéma relationnel MySQL 8.0
-- ============================================================================

CREATE DATABASE IF NOT EXISTS contractflow_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE contractflow_db;

CREATE TABLE IF NOT EXISTS Roles (
    Id INT AUTO_INCREMENT PRIMARY KEY,
    Name VARCHAR(50) NOT NULL UNIQUE,
    Description VARCHAR(255) NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS Users (
    Id INT AUTO_INCREMENT PRIMARY KEY,
    FullName VARCHAR(150) NOT NULL,
    Email VARCHAR(180) NOT NULL UNIQUE,
    PasswordHash VARCHAR(255) NOT NULL,
    RoleId INT NOT NULL,
    Department VARCHAR(100) NULL,
    IsActive TINYINT(1) NOT NULL DEFAULT 1,
    CreatedAt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT FK_Users_Roles FOREIGN KEY (RoleId) REFERENCES Roles(Id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS ContractTypes (
    Id INT AUTO_INCREMENT PRIMARY KEY,
    Name VARCHAR(100) NOT NULL UNIQUE,
    Description VARCHAR(300) NULL,
    IsActive TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS ThirdParties (
    Id INT AUTO_INCREMENT PRIMARY KEY,
    Name VARCHAR(200) NOT NULL,
    Type VARCHAR(30) NOT NULL, -- Client | Supplier | Partner
    ICE VARCHAR(50) NOT NULL UNIQUE,
    Address VARCHAR(300) NULL,
    Email VARCHAR(180) NOT NULL,
    Phone VARCHAR(40) NULL,
    PrimaryContact VARCHAR(150) NULL,
    IsActive TINYINT(1) NOT NULL DEFAULT 1,
    CreatedAt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    INDEX IX_ThirdParties_Type_Active (Type, IsActive)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS Contracts (
    Id INT AUTO_INCREMENT PRIMARY KEY,
    Reference VARCHAR(60) NOT NULL UNIQUE,
    Title VARCHAR(250) NOT NULL,
    ContractTypeId INT NOT NULL,
    ThirdPartyId INT NOT NULL,
    OwnerId INT NOT NULL,
    ParentContractId INT NULL,
    StartDate DATE NOT NULL,
    EndDate DATE NOT NULL,
    Amount DECIMAL(18, 2) NOT NULL DEFAULT 0.00,
    Currency VARCHAR(10) NOT NULL DEFAULT 'MAD',
    Description TEXT NULL,
    Status VARCHAR(30) NOT NULL DEFAULT 'Draft', -- Draft | PendingApproval | Approved | Rejected | Signed | Archived
    CurrentVersion INT NOT NULL DEFAULT 1,
    CreatedAt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    UpdatedAt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT CK_Contracts_Dates CHECK (EndDate > StartDate),
    CONSTRAINT CK_Contracts_Amount CHECK (Amount >= 0),
    CONSTRAINT FK_Contracts_Types FOREIGN KEY (ContractTypeId) REFERENCES ContractTypes(Id) ON DELETE RESTRICT,
    CONSTRAINT FK_Contracts_ThirdParties FOREIGN KEY (ThirdPartyId) REFERENCES ThirdParties(Id) ON DELETE RESTRICT,
    CONSTRAINT FK_Contracts_Owners FOREIGN KEY (OwnerId) REFERENCES Users(Id) ON DELETE RESTRICT,
    CONSTRAINT FK_Contracts_Parent FOREIGN KEY (ParentContractId) REFERENCES Contracts(Id) ON DELETE SET NULL,
    INDEX IX_Contracts_Status_EndDate (Status, EndDate),
    INDEX IX_Contracts_ThirdParty (ThirdPartyId)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS ContractVersions (
    Id INT AUTO_INCREMENT PRIMARY KEY,
    ContractId INT NOT NULL,
    VersionNumber INT NOT NULL,
    Title VARCHAR(250) NOT NULL,
    Amount DECIMAL(18, 2) NOT NULL,
    StartDate DATE NOT NULL,
    EndDate DATE NOT NULL,
    Description TEXT NULL,
    ChangeSummary VARCHAR(500) NULL,
    CreatedById INT NOT NULL,
    CreatedAt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT UK_ContractVersions UNIQUE (ContractId, VersionNumber),
    CONSTRAINT FK_ContractVersions_Contracts FOREIGN KEY (ContractId) REFERENCES Contracts(Id) ON DELETE CASCADE,
    CONSTRAINT FK_ContractVersions_Users FOREIGN KEY (CreatedById) REFERENCES Users(Id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS ContractDocuments (
    Id INT AUTO_INCREMENT PRIMARY KEY,
    ContractId INT NOT NULL,
    FileName VARCHAR(255) NOT NULL,
    StoredFileName VARCHAR(255) NOT NULL,
    MimeType VARCHAR(120) NOT NULL,
    SizeBytes BIGINT NOT NULL,
    DocumentType VARCHAR(40) NOT NULL DEFAULT 'ContractPdf', -- ContractPdf | SignedContract | Annex | Specification | Amendment | Supporting
    VersionNumber INT NOT NULL DEFAULT 1,
    UploadedById INT NOT NULL,
    UploadedAt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT FK_ContractDocuments_Contracts FOREIGN KEY (ContractId) REFERENCES Contracts(Id) ON DELETE CASCADE,
    CONSTRAINT FK_ContractDocuments_Users FOREIGN KEY (UploadedById) REFERENCES Users(Id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS ApprovalHistories (
    Id INT AUTO_INCREMENT PRIMARY KEY,
    ContractId INT NOT NULL,
    UserId INT NOT NULL,
    Decision VARCHAR(30) NOT NULL, -- Submitted | Approved | Rejected | Signed | Archived
    Comment VARCHAR(1000) NULL,
    CreatedAt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT FK_ApprovalHistories_Contracts FOREIGN KEY (ContractId) REFERENCES Contracts(Id) ON DELETE CASCADE,
    CONSTRAINT FK_ApprovalHistories_Users FOREIGN KEY (UserId) REFERENCES Users(Id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS ContractComments (
    Id INT AUTO_INCREMENT PRIMARY KEY,
    ContractId INT NOT NULL,
    UserId INT NOT NULL,
    Content VARCHAR(1500) NOT NULL,
    CreatedAt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT FK_ContractComments_Contracts FOREIGN KEY (ContractId) REFERENCES Contracts(Id) ON DELETE CASCADE,
    CONSTRAINT FK_ContractComments_Users FOREIGN KEY (UserId) REFERENCES Users(Id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS ContractAmendments (
    Id INT AUTO_INCREMENT PRIMARY KEY,
    ContractId INT NOT NULL,
    Reference VARCHAR(60) NOT NULL,
    Title VARCHAR(250) NOT NULL,
    Description VARCHAR(1000) NOT NULL,
    NewAmount DECIMAL(18, 2) NULL,
    NewEndDate DATE NULL,
    CreatedById INT NOT NULL,
    CreatedAt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT FK_ContractAmendments_Contracts FOREIGN KEY (ContractId) REFERENCES Contracts(Id) ON DELETE CASCADE,
    CONSTRAINT FK_ContractAmendments_Users FOREIGN KEY (CreatedById) REFERENCES Users(Id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS Notifications (
    Id INT AUTO_INCREMENT PRIMARY KEY,
    UserId INT NOT NULL,
    ContractId INT NULL,
    Title VARCHAR(200) NOT NULL,
    Message VARCHAR(1000) NOT NULL,
    AlertType VARCHAR(40) NOT NULL, -- ExpirationAlert | WorkflowAlert | System
    ThresholdDays INT NULL,
    IsRead TINYINT(1) NOT NULL DEFAULT 0,
    CreatedAt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT FK_Notifications_Users FOREIGN KEY (UserId) REFERENCES Users(Id) ON DELETE CASCADE,
    CONSTRAINT FK_Notifications_Contracts FOREIGN KEY (ContractId) REFERENCES Contracts(Id) ON DELETE CASCADE,
    INDEX IX_Notifications_User_Read (UserId, IsRead)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS AuditLogs (
    Id INT AUTO_INCREMENT PRIMARY KEY,
    UserId INT NULL,
    Action VARCHAR(80) NOT NULL,
    EntityName VARCHAR(80) NOT NULL,
    EntityId INT NOT NULL,
    OldValue TEXT NULL,
    NewValue TEXT NULL,
    Comment VARCHAR(1000) NULL,
    CreatedAt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT FK_AuditLogs_Users FOREIGN KEY (UserId) REFERENCES Users(Id) ON DELETE SET NULL,
    INDEX IX_AuditLogs_Entity (EntityName, EntityId, CreatedAt)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS AlertSettings (
    Id INT AUTO_INCREMENT PRIMARY KEY,
    DaysBeforeExpiration INT NOT NULL UNIQUE,
    Label VARCHAR(100) NOT NULL,
    IsEnabled TINYINT(1) NOT NULL DEFAULT 1,
    NotifyOwner TINYINT(1) NOT NULL DEFAULT 1,
    NotifyManagers TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB;

-- Seed initial reference data
INSERT IGNORE INTO Roles (Id, Name, Description) VALUES
(1, 'Admin', 'Administrateur plateforme et sécurité'),
(2, 'Manager', 'Responsable habilité à approuver ou rejeter les contrats'),
(3, 'Gestionnaire', 'Gestionnaire opérationnel des contrats et documents'),
(4, 'Lecteur', 'Collaborateur avec accès en lecture seule');

INSERT IGNORE INTO AlertSettings (DaysBeforeExpiration, Label, IsEnabled, NotifyOwner, NotifyManagers) VALUES
(30, 'Alerte préventive 30 jours', 1, 1, 1),
(15, 'Rappel intermédiaire 15 jours', 1, 1, 1),
(7,  'Alerte urgente 7 jours', 1, 1, 1),
(0,  'Expiration le jour même', 1, 1, 1);
