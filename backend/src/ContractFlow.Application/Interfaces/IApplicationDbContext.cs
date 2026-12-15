using ContractFlow.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace ContractFlow.Application.Interfaces;

public interface IApplicationDbContext
{
    DbSet<Role> Roles { get; }
    DbSet<User> Users { get; }
    DbSet<ContractType> ContractTypes { get; }
    DbSet<ThirdParty> ThirdParties { get; }
    DbSet<Contract> Contracts { get; }
    DbSet<ContractVersion> ContractVersions { get; }
    DbSet<ContractDocument> ContractDocuments { get; }
    DbSet<ApprovalHistory> ApprovalHistories { get; }
    DbSet<ContractComment> ContractComments { get; }
    DbSet<ContractAmendment> ContractAmendments { get; }
    DbSet<Notification> Notifications { get; }
    DbSet<AuditLog> AuditLogs { get; }
    DbSet<AlertSetting> AlertSettings { get; }

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}
