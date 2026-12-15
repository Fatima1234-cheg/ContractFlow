using System.Text;
using ContractFlow.Application.DTOs;
using ContractFlow.Application.Interfaces;
using ContractFlow.Domain.Entities;
using ContractFlow.Domain.Enums;
using ContractFlow.Domain.Exceptions;
using ContractFlow.Domain.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace ContractFlow.Application.Services;

public sealed class ContractService : IContractService
{
    private readonly IApplicationDbContext _db;
    private readonly ICurrentUserService _currentUser;
    private readonly IAuditService _audit;

    public ContractService(IApplicationDbContext db, ICurrentUserService currentUser, IAuditService audit)
    {
        _db = db;
        _currentUser = currentUser;
        _audit = audit;
    }

    public async Task<PagedResult<ContractSummaryDto>> GetPagedAsync(ContractFilterQuery query, CancellationToken ct = default)
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var q = BuildFilteredQuery(query, today);

        var totalCount = await q.CountAsync(ct);
        var page = Math.Max(1, query.Page);
        var pageSize = Math.Clamp(query.PageSize, 1, 100);

        var items = await q
            .OrderByDescending(c => c.UpdatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);

        return new PagedResult<ContractSummaryDto>(
            items.Select(c => MapSummary(c, today)).ToList(),
            totalCount,
            page,
            pageSize);
    }

    public async Task<IReadOnlyList<ContractSummaryDto>> GetPendingApprovalsAsync(CancellationToken ct = default)
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var items = await _db.Contracts
            .AsNoTracking()
            .Include(c => c.ContractType)
            .Include(c => c.ThirdParty)
            .Include(c => c.Owner)
            .Where(c => c.Status == ContractStatus.PendingApproval)
            .OrderBy(c => c.UpdatedAt)
            .ToListAsync(ct);

        return items.Select(c => MapSummary(c, today)).ToList();
    }

    public async Task<IReadOnlyList<ContractSummaryDto>> GetCalendarDeadlinesAsync(DateOnly from, DateOnly to, CancellationToken ct = default)
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var items = await _db.Contracts
            .AsNoTracking()
            .Include(c => c.ContractType)
            .Include(c => c.ThirdParty)
            .Include(c => c.Owner)
            .Where(c => c.Status != ContractStatus.Archived &&
                        ((c.EndDate >= from && c.EndDate <= to) || (c.StartDate >= from && c.StartDate <= to)))
            .OrderBy(c => c.EndDate)
            .ToListAsync(ct);

        return items.Select(c => MapSummary(c, today)).ToList();
    }

    public async Task<ContractDetailDto> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var contract = await LoadFullContractAsync(id, ct)
            ?? throw new NotFoundException($"Contrat #{id} introuvable.");

        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        return MapDetail(contract, today);
    }

    public async Task<ContractDetailDto> CreateAsync(CreateContractRequest request, CancellationToken ct = default)
    {
        ValidateContractDatesAndAmount(request.StartDate, request.EndDate, request.Amount);

        if (string.IsNullOrWhiteSpace(request.Title))
            throw new BusinessRuleException("L'intitulé du contrat est obligatoire.");

        var currentUserId = _currentUser.UserId ?? throw new UnauthorizedDomainException("Utilisateur non authentifié.");

        await EnsureTypeAndThirdPartyExistAsync(request.ContractTypeId, request.ThirdPartyId, ct);

        var ownerId = request.OwnerId ?? currentUserId;
        if (!await _db.Users.AnyAsync(u => u.Id == ownerId && u.IsActive, ct))
            throw new BusinessRuleException("Le responsable désigné est introuvable ou inactif.");

        var reference = string.IsNullOrWhiteSpace(request.Reference)
            ? await GenerateReferenceAsync(request.StartDate.Year, ct)
            : request.Reference.Trim().ToUpperInvariant();

        if (await _db.Contracts.AnyAsync(c => c.Reference == reference, ct))
            throw new ConflictException($"La référence '{reference}' est déjà utilisée par un autre contrat.");

        var contract = new Contract
        {
            Reference = reference,
            Title = request.Title.Trim(),
            ContractTypeId = request.ContractTypeId,
            ThirdPartyId = request.ThirdPartyId,
            OwnerId = ownerId,
            StartDate = request.StartDate,
            EndDate = request.EndDate,
            Amount = request.Amount,
            Currency = string.IsNullOrWhiteSpace(request.Currency) ? "MAD" : request.Currency.Trim().ToUpperInvariant(),
            Description = request.Description?.Trim(),
            Status = ContractStatus.Draft,
            CurrentVersion = 1
        };

        contract.Versions.Add(CreateVersionSnapshot(contract, 1, "Création initiale", currentUserId));

        _db.Contracts.Add(contract);
        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(currentUserId, "ContractCreated", nameof(Contract), contract.Id, newValue: $"{contract.Reference} - {contract.Title}", ct: ct);

        return await GetByIdAsync(contract.Id, ct);
    }

    public async Task<ContractDetailDto> UpdateAsync(int id, UpdateContractRequest request, CancellationToken ct = default)
    {
        ValidateContractDatesAndAmount(request.StartDate, request.EndDate, request.Amount);

        var currentUserId = _currentUser.UserId ?? throw new UnauthorizedDomainException("Utilisateur non authentifié.");
        var contract = await _db.Contracts.FirstOrDefaultAsync(c => c.Id == id, ct)
            ?? throw new NotFoundException($"Contrat #{id} introuvable.");

        if (contract.Status == ContractStatus.PendingApproval)
            throw new BusinessRuleException("Un contrat en attente de validation ne peut pas être modifié directement.");

        if (contract.Status == ContractStatus.Signed)
            throw new BusinessRuleException("Un contrat signé ne peut pas être modifié librement. Créez un avenant ou un renouvellement.");

        if (contract.Status == ContractStatus.Archived)
            throw new BusinessRuleException("Un contrat archivé est verrouillé et ne peut plus être modifié.");

        await EnsureTypeAndThirdPartyExistAsync(request.ContractTypeId, request.ThirdPartyId, ct);

        var oldState = $"v{contract.CurrentVersion} | {contract.Title} | {contract.Amount} {contract.Currency} | {contract.Status}";
        var wasApproved = contract.Status == ContractStatus.Approved;

        contract.Title = request.Title.Trim();
        contract.ContractTypeId = request.ContractTypeId;
        contract.ThirdPartyId = request.ThirdPartyId;
        if (request.OwnerId.HasValue)
            contract.OwnerId = request.OwnerId.Value;
        contract.StartDate = request.StartDate;
        contract.EndDate = request.EndDate;
        contract.Amount = request.Amount;
        contract.Currency = string.IsNullOrWhiteSpace(request.Currency) ? "MAD" : request.Currency.Trim().ToUpperInvariant();
        contract.Description = request.Description?.Trim();
        contract.CurrentVersion += 1;
        contract.UpdatedAt = DateTime.UtcNow;

        // If an Approved or Rejected contract is edited, it must return to Draft for fresh validation
        if (wasApproved || contract.Status == ContractStatus.Rejected)
            contract.Status = ContractStatus.Draft;

        var summary = string.IsNullOrWhiteSpace(request.ChangeSummary)
            ? (wasApproved ? "Modification après approbation (revalidation requise)" : "Mise à jour du contrat")
            : request.ChangeSummary.Trim();

        _db.ContractVersions.Add(CreateVersionSnapshot(contract, contract.CurrentVersion, summary, currentUserId));
        await _db.SaveChangesAsync(ct);

        var newState = $"v{contract.CurrentVersion} | {contract.Title} | {contract.Amount} {contract.Currency} | {contract.Status}";
        await _audit.LogAsync(currentUserId, "ContractUpdated", nameof(Contract), contract.Id, oldState, newState, summary, ct);

        return await GetByIdAsync(contract.Id, ct);
    }

    public async Task<ContractDetailDto> DuplicateAsync(int id, CancellationToken ct = default)
    {
        var source = await _db.Contracts.AsNoTracking().FirstOrDefaultAsync(c => c.Id == id, ct)
            ?? throw new NotFoundException($"Contrat #{id} introuvable.");

        var currentUserId = _currentUser.UserId ?? throw new UnauthorizedDomainException("Utilisateur non authentifié.");
        var newRef = await GenerateReferenceAsync(DateTime.UtcNow.Year, ct);

        var copy = new Contract
        {
            Reference = newRef,
            Title = $"{source.Title} (Copie)",
            ContractTypeId = source.ContractTypeId,
            ThirdPartyId = source.ThirdPartyId,
            OwnerId = currentUserId,
            StartDate = source.StartDate,
            EndDate = source.EndDate,
            Amount = source.Amount,
            Currency = source.Currency,
            Description = source.Description,
            Status = ContractStatus.Draft,
            CurrentVersion = 1
        };

        copy.Versions.Add(CreateVersionSnapshot(copy, 1, $"Dupliqué depuis {source.Reference}", currentUserId));
        _db.Contracts.Add(copy);
        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(currentUserId, "ContractDuplicated", nameof(Contract), copy.Id, oldValue: source.Reference, newValue: copy.Reference, ct: ct);
        return await GetByIdAsync(copy.Id, ct);
    }

    public async Task<ContractDetailDto> RenewAsync(int id, RenewContractRequest request, CancellationToken ct = default)
    {
        ValidateContractDatesAndAmount(request.NewStartDate, request.NewEndDate, request.NewAmount);

        var source = await _db.Contracts.AsNoTracking().FirstOrDefaultAsync(c => c.Id == id, ct)
            ?? throw new NotFoundException($"Contrat #{id} introuvable.");

        var currentUserId = _currentUser.UserId ?? throw new UnauthorizedDomainException("Utilisateur non authentifié.");
        var reference = string.IsNullOrWhiteSpace(request.NewReference)
            ? await GenerateReferenceAsync(request.NewStartDate.Year, ct)
            : request.NewReference.Trim().ToUpperInvariant();

        if (await _db.Contracts.AnyAsync(c => c.Reference == reference, ct))
            throw new ConflictException($"La référence '{reference}' existe déjà.");

        var renewed = new Contract
        {
            Reference = reference,
            Title = source.Title,
            ContractTypeId = source.ContractTypeId,
            ThirdPartyId = source.ThirdPartyId,
            OwnerId = currentUserId,
            ParentContractId = source.Id,
            StartDate = request.NewStartDate,
            EndDate = request.NewEndDate,
            Amount = request.NewAmount,
            Currency = source.Currency,
            Description = request.Description?.Trim() ?? source.Description,
            Status = ContractStatus.Draft,
            CurrentVersion = 1
        };

        renewed.Versions.Add(CreateVersionSnapshot(renewed, 1, $"Renouvellement de {source.Reference}", currentUserId));
        _db.Contracts.Add(renewed);
        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(currentUserId, "ContractRenewed", nameof(Contract), renewed.Id, oldValue: source.Reference, newValue: renewed.Reference, ct: ct);
        await _audit.LogAsync(currentUserId, "ContractRenewedTo", nameof(Contract), source.Id, newValue: renewed.Reference, ct: ct);

        return await GetByIdAsync(renewed.Id, ct);
    }

    public async Task<ContractDetailDto> SubmitAsync(int id, WorkflowActionRequest? request, CancellationToken ct = default)
    {
        var currentUserId = _currentUser.UserId ?? throw new UnauthorizedDomainException("Utilisateur non authentifié.");
        var contract = await _db.Contracts.FirstOrDefaultAsync(c => c.Id == id, ct)
            ?? throw new NotFoundException($"Contrat #{id} introuvable.");

        if (contract.Status != ContractStatus.Draft && contract.Status != ContractStatus.Rejected)
            throw new BusinessRuleException("Seul un contrat en brouillon ou rejeté peut être soumis en validation.");

        var oldStatus = contract.Status.ToString();
        contract.Status = ContractStatus.PendingApproval;
        contract.UpdatedAt = DateTime.UtcNow;

        _db.ApprovalHistories.Add(new ApprovalHistory
        {
            ContractId = contract.Id,
            UserId = currentUserId,
            Decision = ApprovalDecision.Submitted,
            Comment = request?.Comment?.Trim()
        });

        // Notify all active Managers
        var managerIds = await _db.Users
            .Include(u => u.Role)
            .Where(u => u.IsActive && (u.Role.Name == RoleNames.Manager || u.Role.Name == RoleNames.Admin))
            .Select(u => u.Id)
            .ToListAsync(ct);

        foreach (var managerId in managerIds)
        {
            _db.Notifications.Add(new Notification
            {
                UserId = managerId,
                ContractId = contract.Id,
                Title = $"Validation requise : {contract.Reference}",
                Message = $"Le contrat « {contract.Title} » a été soumis pour validation.",
                AlertType = "WorkflowAlert"
            });
        }

        await _db.SaveChangesAsync(ct);
        await _audit.LogAsync(currentUserId, "ContractSubmitted", nameof(Contract), contract.Id, oldStatus, contract.Status.ToString(), request?.Comment, ct);

        return await GetByIdAsync(contract.Id, ct);
    }

    public async Task<ContractDetailDto> ApproveAsync(int id, WorkflowActionRequest? request, CancellationToken ct = default)
    {
        var currentUserId = _currentUser.UserId ?? throw new UnauthorizedDomainException("Utilisateur non authentifié.");
        var contract = await _db.Contracts.FirstOrDefaultAsync(c => c.Id == id, ct)
            ?? throw new NotFoundException($"Contrat #{id} introuvable.");

        if (contract.Status != ContractStatus.PendingApproval)
            throw new BusinessRuleException("Seul un contrat en attente de validation peut être approuvé.");

        contract.Status = ContractStatus.Approved;
        contract.UpdatedAt = DateTime.UtcNow;

        _db.ApprovalHistories.Add(new ApprovalHistory
        {
            ContractId = contract.Id,
            UserId = currentUserId,
            Decision = ApprovalDecision.Approved,
            Comment = request?.Comment?.Trim() ?? "Contrat approuvé"
        });

        _db.Notifications.Add(new Notification
        {
            UserId = contract.OwnerId,
            ContractId = contract.Id,
            Title = $"Contrat approuvé : {contract.Reference}",
            Message = $"Votre contrat « {contract.Title} » a été approuvé. Vous pouvez procéder à la signature.",
            AlertType = "WorkflowAlert"
        });

        await _db.SaveChangesAsync(ct);
        await _audit.LogAsync(currentUserId, "ContractApproved", nameof(Contract), contract.Id, "PendingApproval", "Approved", request?.Comment, ct);

        return await GetByIdAsync(contract.Id, ct);
    }

    public async Task<ContractDetailDto> RejectAsync(int id, WorkflowActionRequest request, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.Comment))
            throw new BusinessRuleException("Un motif de rejet est obligatoire.");

        var currentUserId = _currentUser.UserId ?? throw new UnauthorizedDomainException("Utilisateur non authentifié.");
        var contract = await _db.Contracts.FirstOrDefaultAsync(c => c.Id == id, ct)
            ?? throw new NotFoundException($"Contrat #{id} introuvable.");

        if (contract.Status != ContractStatus.PendingApproval)
            throw new BusinessRuleException("Seul un contrat en attente de validation peut être rejeté.");

        var reason = request.Comment.Trim();
        contract.Status = ContractStatus.Rejected;
        contract.UpdatedAt = DateTime.UtcNow;

        _db.ApprovalHistories.Add(new ApprovalHistory
        {
            ContractId = contract.Id,
            UserId = currentUserId,
            Decision = ApprovalDecision.Rejected,
            Comment = reason
        });

        _db.Notifications.Add(new Notification
        {
            UserId = contract.OwnerId,
            ContractId = contract.Id,
            Title = $"Contrat rejeté : {contract.Reference}",
            Message = $"Le contrat « {contract.Title} » a été rejeté. Motif : {reason}",
            AlertType = "WorkflowAlert"
        });

        await _db.SaveChangesAsync(ct);
        await _audit.LogAsync(currentUserId, "ContractRejected", nameof(Contract), contract.Id, "PendingApproval", "Rejected", reason, ct);

        return await GetByIdAsync(contract.Id, ct);
    }

    public async Task<ContractDetailDto> MarkSignedAsync(int id, WorkflowActionRequest? request, CancellationToken ct = default)
    {
        var currentUserId = _currentUser.UserId ?? throw new UnauthorizedDomainException("Utilisateur non authentifié.");
        var contract = await _db.Contracts.Include(c => c.Documents).FirstOrDefaultAsync(c => c.Id == id, ct)
            ?? throw new NotFoundException($"Contrat #{id} introuvable.");

        if (contract.Status != ContractStatus.Approved)
            throw new BusinessRuleException("Un contrat doit être approuvé avant de pouvoir être marqué comme signé.");

        contract.Status = ContractStatus.Signed;
        contract.UpdatedAt = DateTime.UtcNow;

        _db.ApprovalHistories.Add(new ApprovalHistory
        {
            ContractId = contract.Id,
            UserId = currentUserId,
            Decision = ApprovalDecision.Signed,
            Comment = request?.Comment?.Trim() ?? "Version signée enregistrée"
        });

        await _db.SaveChangesAsync(ct);
        await _audit.LogAsync(currentUserId, "ContractSigned", nameof(Contract), contract.Id, "Approved", "Signed", request?.Comment, ct);

        return await GetByIdAsync(contract.Id, ct);
    }

    public async Task<ContractDetailDto> ArchiveAsync(int id, WorkflowActionRequest? request, CancellationToken ct = default)
    {
        var currentUserId = _currentUser.UserId ?? throw new UnauthorizedDomainException("Utilisateur non authentifié.");
        var contract = await _db.Contracts.FirstOrDefaultAsync(c => c.Id == id, ct)
            ?? throw new NotFoundException($"Contrat #{id} introuvable.");

        if (contract.Status == ContractStatus.Archived)
            throw new BusinessRuleException("Ce contrat est déjà archivé.");

        if (contract.Status == ContractStatus.PendingApproval)
            throw new BusinessRuleException("Un contrat en cours de validation ne peut pas être archivé directement.");

        var oldStatus = contract.Status.ToString();
        contract.Status = ContractStatus.Archived;
        contract.UpdatedAt = DateTime.UtcNow;

        _db.ApprovalHistories.Add(new ApprovalHistory
        {
            ContractId = contract.Id,
            UserId = currentUserId,
            Decision = ApprovalDecision.Archived,
            Comment = request?.Comment?.Trim() ?? "Contrat archivé"
        });

        await _db.SaveChangesAsync(ct);
        await _audit.LogAsync(currentUserId, "ContractArchived", nameof(Contract), contract.Id, oldStatus, "Archived", request?.Comment, ct);

        return await GetByIdAsync(contract.Id, ct);
    }

    public async Task<ContractCommentDto> AddCommentAsync(int id, string content, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(content))
            throw new BusinessRuleException("Le commentaire ne peut pas être vide.");

        var currentUserId = _currentUser.UserId ?? throw new UnauthorizedDomainException("Utilisateur non authentifié.");
        var contractExists = await _db.Contracts.AnyAsync(c => c.Id == id, ct);
        if (!contractExists)
            throw new NotFoundException($"Contrat #{id} introuvable.");

        var user = await _db.Users.Include(u => u.Role).FirstAsync(u => u.Id == currentUserId, ct);
        var comment = new ContractComment
        {
            ContractId = id,
            UserId = currentUserId,
            Content = content.Trim()
        };

        _db.ContractComments.Add(comment);
        await _db.SaveChangesAsync(ct);
        await _audit.LogAsync(currentUserId, "CommentAdded", nameof(Contract), id, comment: comment.Content, ct: ct);

        return new ContractCommentDto(comment.Id, user.Id, user.FullName, user.Role.Name, comment.Content, comment.CreatedAt);
    }

    public async Task<ContractAmendmentDto> AddAmendmentAsync(int id, CreateAmendmentRequest request, CancellationToken ct = default)
    {
        var currentUserId = _currentUser.UserId ?? throw new UnauthorizedDomainException("Utilisateur non authentifié.");
        var contract = await _db.Contracts.Include(c => c.Amendments).FirstOrDefaultAsync(c => c.Id == id, ct)
            ?? throw new NotFoundException($"Contrat #{id} introuvable.");

        if (contract.Status != ContractStatus.Signed)
            throw new BusinessRuleException("Un avenant ne peut être ajouté que sur un contrat signé.");

        if (string.IsNullOrWhiteSpace(request.Title) || string.IsNullOrWhiteSpace(request.Description))
            throw new BusinessRuleException("L'intitulé et la description de l'avenant sont obligatoires.");

        if (request.NewAmount.HasValue && request.NewAmount.Value < 0)
            throw new BusinessRuleException("Le nouveau montant doit être positif ou nul.");

        if (request.NewEndDate.HasValue && request.NewEndDate.Value <= contract.StartDate)
            throw new BusinessRuleException("La nouvelle date de fin doit être postérieure à la date de début.");

        var amendmentRef = string.IsNullOrWhiteSpace(request.Reference)
            ? $"{contract.Reference}-AV{contract.Amendments.Count + 1:00}"
            : request.Reference.Trim().ToUpperInvariant();

        var amendment = new ContractAmendment
        {
            ContractId = contract.Id,
            Reference = amendmentRef,
            Title = request.Title.Trim(),
            Description = request.Description.Trim(),
            NewAmount = request.NewAmount,
            NewEndDate = request.NewEndDate,
            CreatedById = currentUserId
        };

        if (request.NewAmount.HasValue) contract.Amount = request.NewAmount.Value;
        if (request.NewEndDate.HasValue) contract.EndDate = request.NewEndDate.Value;
        contract.UpdatedAt = DateTime.UtcNow;

        _db.ContractAmendments.Add(amendment);
        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(currentUserId, "AmendmentAdded", nameof(Contract), contract.Id, newValue: amendmentRef, comment: amendment.Title, ct: ct);
        var user = await _db.Users.FirstAsync(u => u.Id == currentUserId, ct);

        return new ContractAmendmentDto(amendment.Id, amendment.Reference, amendment.Title, amendment.Description, amendment.NewAmount, amendment.NewEndDate, user.FullName, amendment.CreatedAt);
    }

    public async Task<byte[]> ExportCsvAsync(ContractFilterQuery query, CancellationToken ct = default)
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var items = await BuildFilteredQuery(query, today)
            .OrderByDescending(c => c.UpdatedAt)
            .ToListAsync(ct);

        var sb = new StringBuilder();
        sb.AppendLine("Reference;Intitule;Type;Tiers;Responsable;DateDebut;DateFin;Montant;Devise;Statut;JoursRestants");
        foreach (var c in items)
        {
            var summary = MapSummary(c, today);
            sb.AppendLine($"{EscapeCsv(c.Reference)};{EscapeCsv(c.Title)};{EscapeCsv(c.ContractType.Name)};{EscapeCsv(c.ThirdParty.Name)};{EscapeCsv(c.Owner.FullName)};{c.StartDate:yyyy-MM-dd};{c.EndDate:yyyy-MM-dd};{c.Amount:F2};{c.Currency};{c.Status};{summary.DaysRemaining}");
        }

        return Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(sb.ToString())).ToArray();
    }

    private IQueryable<Contract> BuildFilteredQuery(ContractFilterQuery query, DateOnly today)
    {
        var q = _db.Contracts
            .AsNoTracking()
            .Include(c => c.ContractType)
            .Include(c => c.ThirdParty)
            .Include(c => c.Owner)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLower();
            q = q.Where(c =>
                c.Reference.ToLower().Contains(term) ||
                c.Title.ToLower().Contains(term) ||
                c.ThirdParty.Name.ToLower().Contains(term));
        }

        if (query.Status.HasValue)
            q = q.Where(c => c.Status == query.Status.Value);

        if (query.ContractTypeId.HasValue)
            q = q.Where(c => c.ContractTypeId == query.ContractTypeId.Value);

        if (query.ThirdPartyId.HasValue)
            q = q.Where(c => c.ThirdPartyId == query.ThirdPartyId.Value);

        if (query.FromDate.HasValue)
            q = q.Where(c => c.EndDate >= query.FromDate.Value);

        if (query.ToDate.HasValue)
            q = q.Where(c => c.EndDate <= query.ToDate.Value);

        if (query.ExpiredOnly == true)
            q = q.Where(c => c.Status != ContractStatus.Archived && c.EndDate < today);

        if (query.ExpiringSoonOnly == true)
        {
            var limit = today.AddDays(30);
            q = q.Where(c => c.Status != ContractStatus.Archived && c.EndDate >= today && c.EndDate <= limit);
        }

        return q;
    }

    private async Task<Contract?> LoadFullContractAsync(int id, CancellationToken ct) =>
        await _db.Contracts
            .AsNoTracking()
            .Include(c => c.ContractType)
            .Include(c => c.ThirdParty)
            .Include(c => c.Owner)
            .Include(c => c.ParentContract)
            .Include(c => c.Versions).ThenInclude(v => v.CreatedBy)
            .Include(c => c.Documents).ThenInclude(d => d.UploadedBy)
            .Include(c => c.ApprovalHistories).ThenInclude(a => a.User).ThenInclude(u => u.Role)
            .Include(c => c.Comments).ThenInclude(cm => cm.User).ThenInclude(u => u.Role)
            .Include(c => c.Amendments).ThenInclude(am => am.CreatedBy)
            .FirstOrDefaultAsync(c => c.Id == id, ct);

    private async Task EnsureTypeAndThirdPartyExistAsync(int contractTypeId, int thirdPartyId, CancellationToken ct)
    {
        if (!await _db.ContractTypes.AnyAsync(t => t.Id == contractTypeId && t.IsActive, ct))
            throw new BusinessRuleException("Le type de contrat sélectionné est invalide ou inactif.");

        if (!await _db.ThirdParties.AnyAsync(t => t.Id == thirdPartyId && t.IsActive, ct))
            throw new BusinessRuleException("Le tiers sélectionné est introuvable ou désactivé.");
    }

    private async Task<string> GenerateReferenceAsync(int year, CancellationToken ct)
    {
        var prefix = $"CTR-{year}-";
        var count = await _db.Contracts.CountAsync(c => c.Reference.StartsWith(prefix), ct);
        var next = count + 1;
        while (await _db.Contracts.AnyAsync(c => c.Reference == $"{prefix}{next:000}", ct))
            next++;
        return $"{prefix}{next:000}";
    }

    private static void ValidateContractDatesAndAmount(DateOnly startDate, DateOnly endDate, decimal amount)
    {
        if (endDate <= startDate)
            throw new BusinessRuleException("La date de fin doit être strictement postérieure à la date de début.");

        if (amount < 0)
            throw new BusinessRuleException("Le montant du contrat doit être positif ou nul.");
    }

    private static ContractVersion CreateVersionSnapshot(Contract c, int versionNumber, string summary, int userId) => new()
    {
        ContractId = c.Id,
        VersionNumber = versionNumber,
        Title = c.Title,
        Amount = c.Amount,
        StartDate = c.StartDate,
        EndDate = c.EndDate,
        Description = c.Description,
        ChangeSummary = summary,
        CreatedById = userId
    };

    private static string EscapeCsv(string? value)
    {
        if (string.IsNullOrEmpty(value)) return "";
        return $"\"{value.Replace("\"", "\"\"")}\"";
    }

    internal static ContractSummaryDto MapSummary(Contract c, DateOnly today) => new(
        c.Id, c.Reference, c.Title,
        c.ContractTypeId, c.ContractType.Name,
        c.ThirdPartyId, c.ThirdParty.Name,
        c.OwnerId, c.Owner.FullName,
        c.StartDate, c.EndDate, c.Amount, c.Currency, c.Status, c.CurrentVersion,
        c.IsExpired(today), c.IsExpiringSoon(today), c.DaysUntilExpiration(today), c.UpdatedAt);

    private static ContractDetailDto MapDetail(Contract c, DateOnly today) => new(
        c.Id, c.Reference, c.Title,
        c.ContractTypeId, c.ContractType.Name,
        c.ThirdPartyId, c.ThirdParty.Name, c.ThirdParty.ICE, c.ThirdParty.Email,
        c.OwnerId, c.Owner.FullName,
        c.ParentContractId, c.ParentContract?.Reference,
        c.StartDate, c.EndDate, c.Amount, c.Currency, c.Description,
        c.Status, c.CurrentVersion,
        c.IsExpired(today), c.IsExpiringSoon(today), c.DaysUntilExpiration(today),
        c.CreatedAt, c.UpdatedAt,
        c.Versions.OrderByDescending(v => v.VersionNumber)
            .Select(v => new ContractVersionDto(v.Id, v.VersionNumber, v.Title, v.Amount, v.StartDate, v.EndDate, v.Description, v.ChangeSummary, v.CreatedBy.FullName, v.CreatedAt)).ToList(),
        c.Documents.OrderByDescending(d => d.UploadedAt)
            .Select(d => new ContractDocumentDto(d.Id, d.FileName, d.MimeType, d.SizeBytes, d.DocumentType, d.VersionNumber, d.UploadedBy.FullName, d.UploadedAt)).ToList(),
        c.ApprovalHistories.OrderByDescending(a => a.CreatedAt)
            .Select(a => new ApprovalHistoryDto(a.Id, a.User.FullName, a.User.Role.Name, a.Decision, a.Comment, a.CreatedAt)).ToList(),
        c.Comments.OrderBy(cm => cm.CreatedAt)
            .Select(cm => new ContractCommentDto(cm.Id, cm.UserId, cm.User.FullName, cm.User.Role.Name, cm.Content, cm.CreatedAt)).ToList(),
        c.Amendments.OrderByDescending(am => am.CreatedAt)
            .Select(am => new ContractAmendmentDto(am.Id, am.Reference, am.Title, am.Description, am.NewAmount, am.NewEndDate, am.CreatedBy.FullName, am.CreatedAt)).ToList());
}
