using ContractFlow.Application.Interfaces;
using ContractFlow.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace ContractFlow.Infrastructure.Persistence;

public sealed class ApplicationDbContext : DbContext, IApplicationDbContext
{
    public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options) : base(options) { }

    public DbSet<Role> Roles => Set<Role>();
    public DbSet<User> Users => Set<User>();
    public DbSet<ContractType> ContractTypes => Set<ContractType>();
    public DbSet<ThirdParty> ThirdParties => Set<ThirdParty>();
    public DbSet<Contract> Contracts => Set<Contract>();
    public DbSet<ContractVersion> ContractVersions => Set<ContractVersion>();
    public DbSet<ContractDocument> ContractDocuments => Set<ContractDocument>();
    public DbSet<ApprovalHistory> ApprovalHistories => Set<ApprovalHistory>();
    public DbSet<ContractComment> ContractComments => Set<ContractComment>();
    public DbSet<ContractAmendment> ContractAmendments => Set<ContractAmendment>();
    public DbSet<Notification> Notifications => Set<Notification>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();
    public DbSet<AlertSetting> AlertSettings => Set<AlertSetting>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<Role>(e =>
        {
            e.ToTable("Roles");
            e.HasKey(x => x.Id);
            e.Property(x => x.Name).HasMaxLength(50).IsRequired();
            e.HasIndex(x => x.Name).IsUnique();
            e.Property(x => x.Description).HasMaxLength(255);
        });

        modelBuilder.Entity<User>(e =>
        {
            e.ToTable("Users");
            e.HasKey(x => x.Id);
            e.Property(x => x.FullName).HasMaxLength(150).IsRequired();
            e.Property(x => x.Email).HasMaxLength(180).IsRequired();
            e.HasIndex(x => x.Email).IsUnique();
            e.Property(x => x.PasswordHash).HasMaxLength(255).IsRequired();
            e.Property(x => x.Department).HasMaxLength(100);
            e.HasOne(x => x.Role).WithMany(r => r.Users).HasForeignKey(x => x.RoleId).OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<ContractType>(e =>
        {
            e.ToTable("ContractTypes");
            e.HasKey(x => x.Id);
            e.Property(x => x.Name).HasMaxLength(100).IsRequired();
            e.HasIndex(x => x.Name).IsUnique();
            e.Property(x => x.Description).HasMaxLength(300);
        });

        modelBuilder.Entity<ThirdParty>(e =>
        {
            e.ToTable("ThirdParties");
            e.HasKey(x => x.Id);
            e.Property(x => x.Name).HasMaxLength(200).IsRequired();
            e.Property(x => x.Type).HasConversion<string>().HasMaxLength(30).IsRequired();
            e.Property(x => x.ICE).HasMaxLength(50).IsRequired();
            e.HasIndex(x => x.ICE).IsUnique();
            e.Property(x => x.Address).HasMaxLength(300);
            e.Property(x => x.Email).HasMaxLength(180).IsRequired();
            e.Property(x => x.Phone).HasMaxLength(40);
            e.Property(x => x.PrimaryContact).HasMaxLength(150);
            e.HasIndex(x => new { x.Type, x.IsActive });
        });

        modelBuilder.Entity<Contract>(e =>
        {
            e.ToTable("Contracts");
            e.HasKey(x => x.Id);
            e.Property(x => x.Reference).HasMaxLength(60).IsRequired();
            e.HasIndex(x => x.Reference).IsUnique();
            e.Property(x => x.Title).HasMaxLength(250).IsRequired();
            e.Property(x => x.Amount).HasPrecision(18, 2);
            e.Property(x => x.Currency).HasMaxLength(10).HasDefaultValue("MAD");
            e.Property(x => x.Status).HasConversion<string>().HasMaxLength(30).IsRequired();

            e.HasOne(x => x.ContractType).WithMany(t => t.Contracts).HasForeignKey(x => x.ContractTypeId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.ThirdParty).WithMany(t => t.Contracts).HasForeignKey(x => x.ThirdPartyId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.Owner).WithMany(u => u.OwnedContracts).HasForeignKey(x => x.OwnerId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.ParentContract).WithMany().HasForeignKey(x => x.ParentContractId).OnDelete(DeleteBehavior.SetNull);

            e.HasIndex(x => new { x.Status, x.EndDate });
        });

        modelBuilder.Entity<ContractVersion>(e =>
        {
            e.ToTable("ContractVersions");
            e.HasKey(x => x.Id);
            e.Property(x => x.Title).HasMaxLength(250).IsRequired();
            e.Property(x => x.Amount).HasPrecision(18, 2);
            e.Property(x => x.ChangeSummary).HasMaxLength(500);
            e.HasIndex(x => new { x.ContractId, x.VersionNumber }).IsUnique();
            e.HasOne(x => x.Contract).WithMany(c => c.Versions).HasForeignKey(x => x.ContractId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.CreatedBy).WithMany().HasForeignKey(x => x.CreatedById).OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<ContractDocument>(e =>
        {
            e.ToTable("ContractDocuments");
            e.HasKey(x => x.Id);
            e.Property(x => x.FileName).HasMaxLength(255).IsRequired();
            e.Property(x => x.StoredFileName).HasMaxLength(255).IsRequired();
            e.Property(x => x.MimeType).HasMaxLength(120).IsRequired();
            e.Property(x => x.DocumentType).HasConversion<string>().HasMaxLength(40).IsRequired();
            e.HasOne(x => x.Contract).WithMany(c => c.Documents).HasForeignKey(x => x.ContractId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.UploadedBy).WithMany().HasForeignKey(x => x.UploadedById).OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<ApprovalHistory>(e =>
        {
            e.ToTable("ApprovalHistories");
            e.HasKey(x => x.Id);
            e.Property(x => x.Decision).HasConversion<string>().HasMaxLength(30).IsRequired();
            e.Property(x => x.Comment).HasMaxLength(1000);
            e.HasOne(x => x.Contract).WithMany(c => c.ApprovalHistories).HasForeignKey(x => x.ContractId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<ContractComment>(e =>
        {
            e.ToTable("ContractComments");
            e.HasKey(x => x.Id);
            e.Property(x => x.Content).HasMaxLength(1500).IsRequired();
            e.HasOne(x => x.Contract).WithMany(c => c.Comments).HasForeignKey(x => x.ContractId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<ContractAmendment>(e =>
        {
            e.ToTable("ContractAmendments");
            e.HasKey(x => x.Id);
            e.Property(x => x.Reference).HasMaxLength(60).IsRequired();
            e.Property(x => x.Title).HasMaxLength(250).IsRequired();
            e.Property(x => x.Description).HasMaxLength(1000).IsRequired();
            e.Property(x => x.NewAmount).HasPrecision(18, 2);
            e.HasOne(x => x.Contract).WithMany(c => c.Amendments).HasForeignKey(x => x.ContractId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.CreatedBy).WithMany().HasForeignKey(x => x.CreatedById).OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<Notification>(e =>
        {
            e.ToTable("Notifications");
            e.HasKey(x => x.Id);
            e.Property(x => x.Title).HasMaxLength(200).IsRequired();
            e.Property(x => x.Message).HasMaxLength(1000).IsRequired();
            e.Property(x => x.AlertType).HasMaxLength(40).IsRequired();
            e.HasOne(x => x.User).WithMany(u => u.Notifications).HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Contract).WithMany().HasForeignKey(x => x.ContractId).OnDelete(DeleteBehavior.Cascade);
            e.HasIndex(x => new { x.UserId, x.IsRead });
        });

        modelBuilder.Entity<AuditLog>(e =>
        {
            e.ToTable("AuditLogs");
            e.HasKey(x => x.Id);
            e.Property(x => x.Action).HasMaxLength(80).IsRequired();
            e.Property(x => x.EntityName).HasMaxLength(80).IsRequired();
            e.Property(x => x.Comment).HasMaxLength(1000);
            e.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.SetNull);
            e.HasIndex(x => new { x.EntityName, x.EntityId, x.CreatedAt });
        });

        modelBuilder.Entity<AlertSetting>(e =>
        {
            e.ToTable("AlertSettings");
            e.HasKey(x => x.Id);
            e.HasIndex(x => x.DaysBeforeExpiration).IsUnique();
            e.Property(x => x.Label).HasMaxLength(100).IsRequired();
        });
    }
}
