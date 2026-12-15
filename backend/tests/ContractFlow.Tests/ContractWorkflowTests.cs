using ContractFlow.Application.DTOs;
using ContractFlow.Application.Services;
using ContractFlow.Domain.Entities;
using ContractFlow.Domain.Enums;
using ContractFlow.Domain.Exceptions;
using ContractFlow.Domain.Interfaces;
using ContractFlow.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace ContractFlow.Tests;

internal sealed class FakeCurrentUser : ICurrentUserService
{
    public int? UserId { get; set; } = 1;
    public string? Email { get; set; } = "fatima@contractflow.ma";
    public string? Role { get; set; } = RoleNames.Gestionnaire;
    public bool IsAuthenticated => UserId.HasValue;
}

internal sealed class FakeStorage : IFileStorageService
{
    public Task<(string StoredFileName, long SizeBytes)> SaveFileAsync(Stream content, string originalFileName, CancellationToken ct = default) =>
        Task.FromResult(($"fake_{Guid.NewGuid():N}_{originalFileName}", content.Length));

    public Task<Stream> OpenReadAsync(string storedFileName, CancellationToken ct = default) =>
        Task.FromResult<Stream>(new MemoryStream(new byte[] { 1, 2, 3 }));

    public Task DeleteAsync(string storedFileName, CancellationToken ct = default) =>
        Task.CompletedTask;
}

public sealed class ContractWorkflowTests
{
    private static (ApplicationDbContext Db, FakeCurrentUser User, ContractService Contracts, DocumentService Docs, ThirdPartyService ThirdParties) CreateFixture()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase($"ContractFlowTest_{Guid.NewGuid():N}")
            .Options;

        var db = new ApplicationDbContext(options);
        var roleGest = new Role { Id = 1, Name = RoleNames.Gestionnaire };
        var roleMgr = new Role { Id = 2, Name = RoleNames.Manager };
        db.Roles.AddRange(roleGest, roleMgr);

        db.Users.AddRange(
            new User { Id = 1, FullName = "Fatima", Email = "fatima@contractflow.ma", PasswordHash = "hash", RoleId = 1, IsActive = true },
            new User { Id = 2, FullName = "Karim", Email = "manager@contractflow.ma", PasswordHash = "hash", RoleId = 2, IsActive = true }
        );
        db.ContractTypes.Add(new ContractType { Id = 1, Name = "Maintenance", IsActive = true });
        db.ThirdParties.Add(new ThirdParty { Id = 1, Name = "ABC Solutions", Type = ThirdPartyType.Supplier, ICE = "ICE-001", Email = "abc@test.ma", IsActive = true });
        db.SaveChanges();

        var currentUser = new FakeCurrentUser();
        var audit = new AuditService(db);
        var contracts = new ContractService(db, currentUser, audit);
        var docs = new DocumentService(db, new FakeStorage(), currentUser, audit);
        var thirdParties = new ThirdPartyService(db, currentUser, audit);
        return (db, currentUser, contracts, docs, thirdParties);
    }

    [Fact]
    public async Task CreateContract_EndDateBeforeStartDate_ThrowsBusinessRuleException()
    {
        var (_, _, contracts, _, _) = CreateFixture();
        var req = new CreateContractRequest("CTR-TEST-001", "Maintenance IT", 1, 1, 1, new DateOnly(2027, 5, 10), new DateOnly(2027, 5, 1), 10000m, "MAD", null);

        await Assert.ThrowsAsync<BusinessRuleException>(() => contracts.CreateAsync(req));
    }

    [Fact]
    public async Task CreateContract_DuplicateReference_ThrowsConflictException()
    {
        var (_, _, contracts, _, _) = CreateFixture();
        var req = new CreateContractRequest("CTR-DUP-001", "Contrat A", 1, 1, 1, new DateOnly(2027, 1, 1), new DateOnly(2027, 12, 31), 5000m, "MAD", null);
        await contracts.CreateAsync(req);

        await Assert.ThrowsAsync<ConflictException>(() => contracts.CreateAsync(req));
    }

    [Fact]
    public async Task Workflow_RejectWithoutComment_ThrowsBusinessRuleException()
    {
        var (_, user, contracts, _, _) = CreateFixture();
        var created = await contracts.CreateAsync(new CreateContractRequest("CTR-WF-001", "Contrat WF", 1, 1, 1, new DateOnly(2027, 1, 1), new DateOnly(2027, 12, 31), 20000m, "MAD", null));
        await contracts.SubmitAsync(created.Id, new WorkflowActionRequest("Pour validation"));

        user.UserId = 2;
        user.Role = RoleNames.Manager;

        await Assert.ThrowsAsync<BusinessRuleException>(() => contracts.RejectAsync(created.Id, new WorkflowActionRequest("   ")));
    }

    [Fact]
    public async Task Workflow_FullLifecycle_SubmitApproveSign_AndLockUpdates()
    {
        var (_, user, contracts, _, _) = CreateFixture();
        var created = await contracts.CreateAsync(new CreateContractRequest("CTR-LIFE-001", "Contrat Lifecycle", 1, 1, 1, new DateOnly(2027, 1, 1), new DateOnly(2028, 1, 1), 50000m, "MAD", "Desc"));

        var submitted = await contracts.SubmitAsync(created.Id, null);
        Assert.Equal(ContractStatus.PendingApproval, submitted.Status);

        // Cannot edit while pending approval
        await Assert.ThrowsAsync<BusinessRuleException>(() =>
            contracts.UpdateAsync(created.Id, new UpdateContractRequest("Modif", 1, 1, 1, new DateOnly(2027, 1, 1), new DateOnly(2028, 1, 1), 60000m, "MAD", null, null)));

        user.UserId = 2;
        user.Role = RoleNames.Manager;
        var approved = await contracts.ApproveAsync(created.Id, new WorkflowActionRequest("OK"));
        Assert.Equal(ContractStatus.Approved, approved.Status);

        user.UserId = 1;
        user.Role = RoleNames.Gestionnaire;
        var signed = await contracts.MarkSignedAsync(created.Id, new WorkflowActionRequest("Signé"));
        Assert.Equal(ContractStatus.Signed, signed.Status);

        // Signed contract cannot be updated ordinarily
        await Assert.ThrowsAsync<BusinessRuleException>(() =>
            contracts.UpdateAsync(created.Id, new UpdateContractRequest("Modif", 1, 1, 1, new DateOnly(2027, 1, 1), new DateOnly(2028, 1, 1), 60000m, "MAD", null, null)));
    }

    [Fact]
    public async Task ApprovedContract_WhenMainPdfUploaded_ResetsToDraftForRevalidation()
    {
        var (_, user, contracts, docs, _) = CreateFixture();
        var created = await contracts.CreateAsync(new CreateContractRequest("CTR-DOC-001", "Contrat Doc", 1, 1, 1, new DateOnly(2027, 1, 1), new DateOnly(2027, 12, 31), 12000m, "MAD", null));
        await contracts.SubmitAsync(created.Id, null);

        user.UserId = 2;
        await contracts.ApproveAsync(created.Id, null);

        user.UserId = 1;
        using var ms = new MemoryStream(new byte[] { 10, 20, 30 });
        await docs.UploadAsync(created.Id, ms, "contract-v2.pdf", "application/pdf", 3, DocumentType.ContractPdf);

        var reloaded = await contracts.GetByIdAsync(created.Id);
        Assert.Equal(ContractStatus.Draft, reloaded.Status);
    }

    [Fact]
    public async Task RenewContract_CreatesLinkedDraftWithNewDates()
    {
        var (_, _, contracts, _, _) = CreateFixture();
        var created = await contracts.CreateAsync(new CreateContractRequest("CTR-REN-001", "Maintenance Serveurs", 1, 1, 1, new DateOnly(2026, 1, 1), new DateOnly(2026, 12, 31), 30000m, "MAD", null));

        var renewed = await contracts.RenewAsync(created.Id, new RenewContractRequest("CTR-REN-002", new DateOnly(2027, 1, 1), new DateOnly(2027, 12, 31), 33000m, "Reconduction"));

        Assert.Equal(created.Id, renewed.ParentContractId);
        Assert.Equal(created.Reference, renewed.ParentContractReference);
        Assert.Equal(ContractStatus.Draft, renewed.Status);
        Assert.Equal(33000m, renewed.Amount);
    }

    [Fact]
    public async Task ThirdParty_Deactivate_KeepsRecordAndHistory()
    {
        var (_, _, _, _, thirdParties) = CreateFixture();
        await thirdParties.DeactivateAsync(1);
        var fetched = await thirdParties.GetByIdAsync(1);
        Assert.False(fetched.IsActive);
    }
}
