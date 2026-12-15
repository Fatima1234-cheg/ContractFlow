using ContractFlow.Domain.Entities;
using ContractFlow.Domain.Enums;
using ContractFlow.Domain.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace ContractFlow.Infrastructure.Persistence;

public static class DbSeeder
{
    public static async Task SeedAsync(ApplicationDbContext db, IPasswordHasher hasher, CancellationToken ct = default)
    {
        if (!await db.Roles.AnyAsync(ct))
        {
            db.Roles.AddRange(
                new Role { Name = RoleNames.Admin, Description = "Administrateur plateforme et sécurité" },
                new Role { Name = RoleNames.Manager, Description = "Responsable habilité à approuver ou rejeter les contrats" },
                new Role { Name = RoleNames.Gestionnaire, Description = "Gestionnaire opérationnel des contrats et documents" },
                new Role { Name = RoleNames.Lecteur, Description = "Collaborateur avec accès en lecture seule" }
            );
            await db.SaveChangesAsync(ct);
        }

        if (!await db.AlertSettings.AnyAsync(ct))
        {
            db.AlertSettings.AddRange(
                new AlertSetting { DaysBeforeExpiration = 30, Label = "Alerte préventive 30 jours", IsEnabled = true, NotifyOwner = true, NotifyManagers = true },
                new AlertSetting { DaysBeforeExpiration = 15, Label = "Rappel intermédiaire 15 jours", IsEnabled = true, NotifyOwner = true, NotifyManagers = true },
                new AlertSetting { DaysBeforeExpiration = 7, Label = "Alerte urgente 7 jours", IsEnabled = true, NotifyOwner = true, NotifyManagers = true },
                new AlertSetting { DaysBeforeExpiration = 0, Label = "Expiration le jour même", IsEnabled = true, NotifyOwner = true, NotifyManagers = true }
            );
            await db.SaveChangesAsync(ct);
        }

        if (!await db.Users.AnyAsync(ct))
        {
            var roles = await db.Roles.ToDictionaryAsync(r => r.Name, r => r.Id, ct);
            var defaultHash = hasher.Hash("ContractFlow@2026");

            db.Users.AddRange(
                new User { FullName = "Youssef El Amrani", Email = "admin@contractflow.ma", PasswordHash = defaultHash, RoleId = roles[RoleNames.Admin], Department = "Direction SI", IsActive = true },
                new User { FullName = "Karim Benjelloun", Email = "manager@contractflow.ma", PasswordHash = defaultHash, RoleId = roles[RoleNames.Manager], Department = "Direction Juridique", IsActive = true },
                new User { FullName = "Fatima Chegdani", Email = "fatima@contractflow.ma", PasswordHash = defaultHash, RoleId = roles[RoleNames.Gestionnaire], Department = "Achats & Contrats", IsActive = true },
                new User { FullName = "Salma Berrada", Email = "lecteur@contractflow.ma", PasswordHash = defaultHash, RoleId = roles[RoleNames.Lecteur], Department = "Finance", IsActive = true }
            );
            await db.SaveChangesAsync(ct);
        }

        if (!await db.ContractTypes.AnyAsync(ct))
        {
            db.ContractTypes.AddRange(
                new ContractType { Name = "Prestation de services", Description = "Services IT, conseil, ingénierie et support", IsActive = true },
                new ContractType { Name = "Maintenance", Description = "Maintenance matérielle, logicielle et SLA", IsActive = true },
                new ContractType { Name = "Contrat commercial", Description = "Accords clients et ventes B2B", IsActive = true },
                new ContractType { Name = "Partenariat", Description = "Alliances stratégiques et co-traitance", IsActive = true },
                new ContractType { Name = "Location & Bail", Description = "Baux commerciaux et location d'équipements", IsActive = true },
                new ContractType { Name = "Contrat de travail", Description = "Contrats RH CDI / CDD / Stage", IsActive = true }
            );
            await db.SaveChangesAsync(ct);
        }

        if (!await db.ThirdParties.AnyAsync(ct))
        {
            db.ThirdParties.AddRange(
                new ThirdParty { Name = "ABC Solutions SARL", Type = ThirdPartyType.Supplier, ICE = "001524896000045", Address = "Technopark, Route de Nouaceur, Casablanca", Email = "contact@abcsolutions.ma", Phone = "+212 522 48 90 12", PrimaryContact = "Mehdi Tazi", IsActive = true },
                new ThirdParty { Name = "Maroc Transport & Logistique", Type = ThirdPartyType.Supplier, ICE = "002387412000018", Address = "Zone Industrielle Ain Sebaa, Casablanca", Email = "commercial@maroctransport.ma", Phone = "+212 522 35 11 40", PrimaryContact = "Nadia Chraibi", IsActive = true },
                new ThirdParty { Name = "XYZ Consulting Group", Type = ThirdPartyType.Partner, ICE = "001982345000072", Address = "Quartier Agdal, Avenue Fal Ould Oumeir, Rabat", Email = "partenariat@xyzconsulting.ma", Phone = "+212 537 68 22 05", PrimaryContact = "Omar Kettani", IsActive = true },
                new ThirdParty { Name = "Atlas Retail Maroc", Type = ThirdPartyType.Client, ICE = "003112987000091", Address = "Boulevard d'Anfa, Casablanca", Email = "achats@atlasretail.ma", Phone = "+212 522 94 77 30", PrimaryContact = "Hajar Idrissi", IsActive = true },
                new ThirdParty { Name = "Maroc Immo Business", Type = ThirdPartyType.Supplier, ICE = "001745230000033", Address = "Marina Center, Casablanca", Email = "gestion@marocimmo.ma", Phone = "+212 522 20 55 80", PrimaryContact = "Rachid Bennani", IsActive = true }
            );
            await db.SaveChangesAsync(ct);
        }

        if (!await db.Contracts.AnyAsync(ct))
        {
            var fatima = await db.Users.FirstAsync(u => u.Email == "fatima@contractflow.ma", ct);
            var manager = await db.Users.FirstAsync(u => u.Email == "manager@contractflow.ma", ct);
            var types = await db.ContractTypes.ToDictionaryAsync(t => t.Name, t => t.Id, ct);
            var parties = await db.ThirdParties.ToDictionaryAsync(p => p.Name, p => p.Id, ct);

            var today = DateOnly.FromDateTime(DateTime.UtcNow);

            var c1 = new Contract
            {
                Reference = "CTR-2026-001",
                Title = "Maintenance du parc informatique & Infogérance",
                ContractTypeId = types["Maintenance"],
                ThirdPartyId = parties["ABC Solutions SARL"],
                OwnerId = fatima.Id,
                StartDate = today.AddMonths(-11),
                EndDate = today.AddDays(12),
                Amount = 120000m,
                Currency = "MAD",
                Description = "Contrat annuel de maintenance préventive et corrective du parc serveurs et postes de travail.",
                Status = ContractStatus.Signed,
                CurrentVersion = 1,
                CreatedAt = DateTime.UtcNow.AddMonths(-5)
            };
            c1.Versions.Add(new ContractVersion { VersionNumber = 1, Title = c1.Title, Amount = c1.Amount, StartDate = c1.StartDate, EndDate = c1.EndDate, Description = c1.Description, ChangeSummary = "Version initiale signée", CreatedById = fatima.Id });
            c1.ApprovalHistories.Add(new ApprovalHistory { UserId = fatima.Id, Decision = ApprovalDecision.Submitted, Comment = "Dossier complet avec SLA", CreatedAt = DateTime.UtcNow.AddMonths(-5) });
            c1.ApprovalHistories.Add(new ApprovalHistory { UserId = manager.Id, Decision = ApprovalDecision.Approved, Comment = "SLA validé par la direction", CreatedAt = DateTime.UtcNow.AddMonths(-5).AddDays(1) });
            c1.ApprovalHistories.Add(new ApprovalHistory { UserId = fatima.Id, Decision = ApprovalDecision.Signed, Comment = "Exemplaire signé déposé", CreatedAt = DateTime.UtcNow.AddMonths(-5).AddDays(2) });

            var c2 = new Contract
            {
                Reference = "CTR-2026-002",
                Title = "Prestation Conseil & Transformation Digitale",
                ContractTypeId = types["Prestation de services"],
                ThirdPartyId = parties["XYZ Consulting Group"],
                OwnerId = fatima.Id,
                StartDate = today.AddDays(5),
                EndDate = today.AddMonths(10),
                Amount = 245000m,
                Currency = "MAD",
                Description = "Accompagnement AMOA et intégration ERP sur 10 mois.",
                Status = ContractStatus.PendingApproval,
                CurrentVersion = 1,
                CreatedAt = DateTime.UtcNow.AddMonths(-1)
            };
            c2.Versions.Add(new ContractVersion { VersionNumber = 1, Title = c2.Title, Amount = c2.Amount, StartDate = c2.StartDate, EndDate = c2.EndDate, Description = c2.Description, ChangeSummary = "Création initiale", CreatedById = fatima.Id });
            c2.ApprovalHistories.Add(new ApprovalHistory { UserId = fatima.Id, Decision = ApprovalDecision.Submitted, Comment = "Merci de valider avant démarrage", CreatedAt = DateTime.UtcNow.AddDays(-2) });

            var c3 = new Contract
            {
                Reference = "CTR-2026-003",
                Title = "Bail Bureaux Siège Marina Center",
                ContractTypeId = types["Location & Bail"],
                ThirdPartyId = parties["Maroc Immo Business"],
                OwnerId = fatima.Id,
                StartDate = today.AddMonths(-14),
                EndDate = today.AddDays(-10),
                Amount = 360000m,
                Currency = "MAD",
                Description = "Location plateau bureaux 450m² — renouvellement à étudier.",
                Status = ContractStatus.Signed,
                CurrentVersion = 1,
                CreatedAt = DateTime.UtcNow.AddMonths(-4)
            };
            c3.Versions.Add(new ContractVersion { VersionNumber = 1, Title = c3.Title, Amount = c3.Amount, StartDate = c3.StartDate, EndDate = c3.EndDate, Description = c3.Description, ChangeSummary = "Version initiale", CreatedById = fatima.Id });

            var c4 = new Contract
            {
                Reference = "CTR-2026-004",
                Title = "Contrat Cadre Transport National",
                ContractTypeId = types["Prestation de services"],
                ThirdPartyId = parties["Maroc Transport & Logistique"],
                OwnerId = fatima.Id,
                StartDate = today.AddMonths(-3),
                EndDate = today.AddDays(25),
                Amount = 85000m,
                Currency = "MAD",
                Description = "Distribution inter-villes Casablanca - Rabat - Tanger.",
                Status = ContractStatus.Approved,
                CurrentVersion = 1,
                CreatedAt = DateTime.UtcNow.AddMonths(-2)
            };
            c4.Versions.Add(new ContractVersion { VersionNumber = 1, Title = c4.Title, Amount = c4.Amount, StartDate = c4.StartDate, EndDate = c4.EndDate, Description = c4.Description, ChangeSummary = "Version initiale", CreatedById = fatima.Id });
            c4.ApprovalHistories.Add(new ApprovalHistory { UserId = fatima.Id, Decision = ApprovalDecision.Submitted, Comment = "Tarifs négociés -8%", CreatedAt = DateTime.UtcNow.AddMonths(-2) });
            c4.ApprovalHistories.Add(new ApprovalHistory { UserId = manager.Id, Decision = ApprovalDecision.Approved, Comment = "Accord validé", CreatedAt = DateTime.UtcNow.AddMonths(-2).AddDays(1) });

            var c5 = new Contract
            {
                Reference = "CTR-2026-005",
                Title = "Contrat Commercial Fourniture Plateforme Retail",
                ContractTypeId = types["Contrat commercial"],
                ThirdPartyId = parties["Atlas Retail Maroc"],
                OwnerId = fatima.Id,
                StartDate = today.AddMonths(-2),
                EndDate = today.AddMonths(10),
                Amount = 410000m,
                Currency = "MAD",
                Description = "Licence annuelle et support dédié pour 15 points de vente.",
                Status = ContractStatus.Signed,
                CurrentVersion = 1,
                CreatedAt = DateTime.UtcNow.AddDays(-20)
            };
            c5.Versions.Add(new ContractVersion { VersionNumber = 1, Title = c5.Title, Amount = c5.Amount, StartDate = c5.StartDate, EndDate = c5.EndDate, Description = c5.Description, ChangeSummary = "Version initiale", CreatedById = fatima.Id });

            var c6 = new Contract
            {
                Reference = "CTR-2026-006",
                Title = "Partenariat Intégration Cloud Sécurisé",
                ContractTypeId = types["Partenariat"],
                ThirdPartyId = parties["ABC Solutions SARL"],
                OwnerId = fatima.Id,
                StartDate = today.AddDays(10),
                EndDate = today.AddMonths(12),
                Amount = 150000m,
                Currency = "MAD",
                Description = "Projet de brouillon en cours de rédaction avec le partenaire technique.",
                Status = ContractStatus.Draft,
                CurrentVersion = 1,
                CreatedAt = DateTime.UtcNow.AddDays(-5)
            };
            c6.Versions.Add(new ContractVersion { VersionNumber = 1, Title = c6.Title, Amount = c6.Amount, StartDate = c6.StartDate, EndDate = c6.EndDate, Description = c6.Description, ChangeSummary = "Brouillon initial", CreatedById = fatima.Id });

            db.Contracts.AddRange(c1, c2, c3, c4, c5, c6);
            await db.SaveChangesAsync(ct);

            db.AuditLogs.AddRange(
                new AuditLog { UserId = fatima.Id, Action = "ContractCreated", EntityName = nameof(Contract), EntityId = c1.Id, NewValue = c1.Reference, CreatedAt = DateTime.UtcNow.AddMonths(-5) },
                new AuditLog { UserId = manager.Id, Action = "ContractApproved", EntityName = nameof(Contract), EntityId = c1.Id, OldValue = "PendingApproval", NewValue = "Approved", CreatedAt = DateTime.UtcNow.AddMonths(-5).AddDays(1) },
                new AuditLog { UserId = fatima.Id, Action = "ContractSubmitted", EntityName = nameof(Contract), EntityId = c2.Id, OldValue = "Draft", NewValue = "PendingApproval", CreatedAt = DateTime.UtcNow.AddDays(-2) }
            );
            await db.SaveChangesAsync(ct);
        }
    }
}
