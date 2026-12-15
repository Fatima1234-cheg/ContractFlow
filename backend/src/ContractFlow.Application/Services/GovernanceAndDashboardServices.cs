using ContractFlow.Application.DTOs;
using ContractFlow.Application.Interfaces;
using ContractFlow.Domain.Entities;
using ContractFlow.Domain.Enums;
using ContractFlow.Domain.Exceptions;
using ContractFlow.Domain.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace ContractFlow.Application.Services;

public sealed class AuditService : IAuditService
{
    private readonly IApplicationDbContext _db;

    public AuditService(IApplicationDbContext db) => _db = db;

    public async Task LogAsync(int? userId, string action, string entityName, int entityId, string? oldValue = null, string? newValue = null, string? comment = null, CancellationToken ct = default)
    {
        _db.AuditLogs.Add(new AuditLog
        {
            UserId = userId,
            Action = action,
            EntityName = entityName,
            EntityId = entityId,
            OldValue = oldValue,
            NewValue = newValue,
            Comment = comment
        });
        await _db.SaveChangesAsync(ct);
    }

    public async Task<PagedResult<AuditLogDto>> GetLogsAsync(string? entityName, int? entityId, int page = 1, int pageSize = 25, CancellationToken ct = default)
    {
        var query = _db.AuditLogs.AsNoTracking().Include(a => a.User).AsQueryable();

        if (!string.IsNullOrWhiteSpace(entityName))
            query = query.Where(a => a.EntityName == entityName);

        if (entityId.HasValue)
            query = query.Where(a => a.EntityId == entityId.Value);

        var total = await query.CountAsync(ct);
        var p = Math.Max(1, page);
        var ps = Math.Clamp(pageSize, 1, 100);

        var items = await query
            .OrderByDescending(a => a.CreatedAt)
            .Skip((p - 1) * ps)
            .Take(ps)
            .Select(a => new AuditLogDto(
                a.Id, a.UserId, a.User != null ? a.User.FullName : "Système",
                a.Action, a.EntityName, a.EntityId, a.OldValue, a.NewValue, a.Comment, a.CreatedAt))
            .ToListAsync(ct);

        return new PagedResult<AuditLogDto>(items, total, p, ps);
    }
}

public sealed class NotificationService : INotificationService
{
    private readonly IApplicationDbContext _db;
    private readonly ICurrentUserService _currentUser;

    public NotificationService(IApplicationDbContext db, ICurrentUserService currentUser)
    {
        _db = db;
        _currentUser = currentUser;
    }

    public async Task<IReadOnlyList<NotificationDto>> GetMyNotificationsAsync(bool unreadOnly = false, CancellationToken ct = default)
    {
        var userId = _currentUser.UserId ?? throw new UnauthorizedDomainException("Utilisateur non authentifié.");
        var query = _db.Notifications
            .AsNoTracking()
            .Include(n => n.Contract)
            .Where(n => n.UserId == userId);

        if (unreadOnly)
            query = query.Where(n => !n.IsRead);

        return await query
            .OrderByDescending(n => n.CreatedAt)
            .Take(50)
            .Select(n => new NotificationDto(
                n.Id, n.ContractId, n.Contract != null ? n.Contract.Reference : null,
                n.Title, n.Message, n.AlertType, n.ThresholdDays, n.IsRead, n.CreatedAt))
            .ToListAsync(ct);
    }

    public async Task MarkAsReadAsync(int id, CancellationToken ct = default)
    {
        var userId = _currentUser.UserId ?? throw new UnauthorizedDomainException("Utilisateur non authentifié.");
        var notif = await _db.Notifications.FirstOrDefaultAsync(n => n.Id == id && n.UserId == userId, ct)
            ?? throw new NotFoundException("Notification introuvable.");

        notif.IsRead = true;
        await _db.SaveChangesAsync(ct);
    }

    public async Task MarkAllAsReadAsync(CancellationToken ct = default)
    {
        var userId = _currentUser.UserId ?? throw new UnauthorizedDomainException("Utilisateur non authentifié.");
        var unread = await _db.Notifications.Where(n => n.UserId == userId && !n.IsRead).ToListAsync(ct);
        foreach (var n in unread) n.IsRead = true;
        await _db.SaveChangesAsync(ct);
    }
}

public sealed class DashboardService : IDashboardService
{
    private readonly IApplicationDbContext _db;

    public DashboardService(IApplicationDbContext db) => _db = db;

    public async Task<DashboardStatisticsDto> GetStatisticsAsync(DashboardFilterQuery filter, CancellationToken ct = default)
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var query = _db.Contracts
            .AsNoTracking()
            .Include(c => c.ContractType)
            .Include(c => c.ThirdParty)
            .AsQueryable();

        if (filter.FromDate.HasValue)
            query = query.Where(c => c.StartDate >= filter.FromDate.Value);
        if (filter.ToDate.HasValue)
            query = query.Where(c => c.EndDate <= filter.ToDate.Value);
        if (filter.ContractTypeId.HasValue)
            query = query.Where(c => c.ContractTypeId == filter.ContractTypeId.Value);
        if (filter.ThirdPartyId.HasValue)
            query = query.Where(c => c.ThirdPartyId == filter.ThirdPartyId.Value);
        if (filter.Status.HasValue)
            query = query.Where(c => c.Status == filter.Status.Value);

        var contracts = await query.ToListAsync(ct);

        var total = contracts.Count;
        var active = contracts.Count(c => (c.Status == ContractStatus.Signed || c.Status == ContractStatus.Approved) && c.EndDate >= today);
        var pending = contracts.Count(c => c.Status == ContractStatus.PendingApproval);
        var expiringSoon = contracts.Count(c => c.IsExpiringSoon(today, 30));
        var expired = contracts.Count(c => c.IsExpired(today));
        var totalAmount = contracts.Where(c => c.Status != ContractStatus.Archived && c.Status != ContractStatus.Rejected).Sum(c => c.Amount);

        var byStatus = contracts
            .GroupBy(c => c.Status.ToString())
            .Select(g => new StatusCountDto(g.Key, g.Count(), g.Sum(x => x.Amount)))
            .ToList();

        var byType = contracts
            .GroupBy(c => c.ContractType.Name)
            .Select(g => new TypeCountDto(g.Key, g.Count(), g.Sum(x => x.Amount)))
            .OrderByDescending(x => x.TotalAmount)
            .ToList();

        var monthlyEvolution = Enumerable.Range(-5, 6)
            .Select(offset =>
            {
                var dt = new DateTime(today.Year, today.Month, 1).AddMonths(offset);
                var label = dt.ToString("yyyy-MM");
                var matches = contracts.Where(c => c.CreatedAt.Year == dt.Year && c.CreatedAt.Month == dt.Month).ToList();
                return new MonthlyCountDto(label, matches.Count, matches.Sum(x => x.Amount));
            })
            .ToList();

        var upcomingByMonth = Enumerable.Range(0, 6)
            .Select(offset =>
            {
                var dt = new DateTime(today.Year, today.Month, 1).AddMonths(offset);
                var label = dt.ToString("yyyy-MM");
                var matches = contracts.Where(c => c.Status != ContractStatus.Archived && c.EndDate.Year == dt.Year && c.EndDate.Month == dt.Month).ToList();
                return new MonthlyCountDto(label, matches.Count, matches.Sum(x => x.Amount));
            })
            .ToList();

        var urgent = contracts
            .Where(c => c.Status != ContractStatus.Archived && c.DaysUntilExpiration(today) <= 45)
            .OrderBy(c => c.EndDate)
            .Take(8)
            .Select(c => new UpcomingDeadlineDto(
                c.Id, c.Reference, c.Title, c.ThirdParty.Name,
                c.EndDate, c.DaysUntilExpiration(today), c.Amount, c.Currency, c.Status.ToString()))
            .ToList();

        return new DashboardStatisticsDto(
            total, active, pending, expiringSoon, expired, totalAmount,
            byStatus, byType, monthlyEvolution, upcomingByMonth, urgent);
    }
}

public sealed class AdminSettingsService : IAdminSettingsService
{
    private readonly IApplicationDbContext _db;

    public AdminSettingsService(IApplicationDbContext db) => _db = db;

    public async Task<IReadOnlyList<ContractTypeDto>> GetContractTypesAsync(bool includeInactive = true, CancellationToken ct = default)
    {
        var query = _db.ContractTypes.AsNoTracking().AsQueryable();
        if (!includeInactive) query = query.Where(t => t.IsActive);
        return await query.OrderBy(t => t.Name)
            .Select(t => new ContractTypeDto(t.Id, t.Name, t.Description, t.IsActive))
            .ToListAsync(ct);
    }

    public async Task<ContractTypeDto> CreateContractTypeAsync(UpsertContractTypeRequest request, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.Name))
            throw new BusinessRuleException("Le nom du type de contrat est obligatoire.");

        var name = request.Name.Trim();
        if (await _db.ContractTypes.AnyAsync(t => t.Name.ToLower() == name.ToLower(), ct))
            throw new ConflictException($"Le type '{name}' existe déjà.");

        var entity = new ContractType { Name = name, Description = request.Description?.Trim(), IsActive = request.IsActive };
        _db.ContractTypes.Add(entity);
        await _db.SaveChangesAsync(ct);

        return new ContractTypeDto(entity.Id, entity.Name, entity.Description, entity.IsActive);
    }

    public async Task<ContractTypeDto> UpdateContractTypeAsync(int id, UpsertContractTypeRequest request, CancellationToken ct = default)
    {
        var entity = await _db.ContractTypes.FirstOrDefaultAsync(t => t.Id == id, ct)
            ?? throw new NotFoundException("Type de contrat introuvable.");

        entity.Name = request.Name.Trim();
        entity.Description = request.Description?.Trim();
        entity.IsActive = request.IsActive;
        await _db.SaveChangesAsync(ct);

        return new ContractTypeDto(entity.Id, entity.Name, entity.Description, entity.IsActive);
    }

    public async Task<IReadOnlyList<AlertSettingDto>> GetAlertSettingsAsync(CancellationToken ct = default) =>
        await _db.AlertSettings.AsNoTracking()
            .OrderByDescending(a => a.DaysBeforeExpiration)
            .Select(a => new AlertSettingDto(a.Id, a.DaysBeforeExpiration, a.Label, a.IsEnabled, a.NotifyOwner, a.NotifyManagers))
            .ToListAsync(ct);

    public async Task<AlertSettingDto> UpdateAlertSettingAsync(int id, UpdateAlertSettingRequest request, CancellationToken ct = default)
    {
        var entity = await _db.AlertSettings.FirstOrDefaultAsync(a => a.Id == id, ct)
            ?? throw new NotFoundException("Paramètre d'alerte introuvable.");

        entity.Label = request.Label.Trim();
        entity.IsEnabled = request.IsEnabled;
        entity.NotifyOwner = request.NotifyOwner;
        entity.NotifyManagers = request.NotifyManagers;
        await _db.SaveChangesAsync(ct);

        return new AlertSettingDto(entity.Id, entity.DaysBeforeExpiration, entity.Label, entity.IsEnabled, entity.NotifyOwner, entity.NotifyManagers);
    }
}
