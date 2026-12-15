using ContractFlow.Application.DTOs;
using ContractFlow.Application.Interfaces;
using ContractFlow.Domain.Entities;
using ContractFlow.Domain.Enums;
using ContractFlow.Domain.Exceptions;
using ContractFlow.Domain.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace ContractFlow.Application.Services;

public sealed class ThirdPartyService : IThirdPartyService
{
    private readonly IApplicationDbContext _db;
    private readonly ICurrentUserService _currentUser;
    private readonly IAuditService _audit;

    public ThirdPartyService(IApplicationDbContext db, ICurrentUserService currentUser, IAuditService audit)
    {
        _db = db;
        _currentUser = currentUser;
        _audit = audit;
    }

    public async Task<IReadOnlyList<ThirdPartyDto>> GetAllAsync(string? search, ThirdPartyType? type, bool includeInactive = true, CancellationToken ct = default)
    {
        var query = _db.ThirdParties.AsNoTracking().AsQueryable();

        if (!includeInactive)
            query = query.Where(t => t.IsActive);

        if (type.HasValue)
            query = query.Where(t => t.Type == type.Value);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(t =>
                t.Name.ToLower().Contains(term) ||
                t.ICE.ToLower().Contains(term) ||
                t.Email.ToLower().Contains(term) ||
                (t.PrimaryContact != null && t.PrimaryContact.ToLower().Contains(term)));
        }

        return await query
            .OrderByDescending(t => t.IsActive)
            .ThenBy(t => t.Name)
            .Select(t => new ThirdPartyDto(
                t.Id, t.Name, t.Type, t.ICE, t.Address, t.Email, t.Phone, t.PrimaryContact,
                t.IsActive, t.CreatedAt, t.Contracts.Count))
            .ToListAsync(ct);
    }

    public async Task<ThirdPartyDto> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var dto = await _db.ThirdParties
            .AsNoTracking()
            .Where(t => t.Id == id)
            .Select(t => new ThirdPartyDto(
                t.Id, t.Name, t.Type, t.ICE, t.Address, t.Email, t.Phone, t.PrimaryContact,
                t.IsActive, t.CreatedAt, t.Contracts.Count))
            .FirstOrDefaultAsync(ct);

        return dto ?? throw new NotFoundException($"Tiers #{id} introuvable.");
    }

    public async Task<IReadOnlyList<ContractSummaryDto>> GetContractsAsync(int thirdPartyId, CancellationToken ct = default)
    {
        if (!await _db.ThirdParties.AnyAsync(t => t.Id == thirdPartyId, ct))
            throw new NotFoundException($"Tiers #{thirdPartyId} introuvable.");

        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var contracts = await _db.Contracts
            .AsNoTracking()
            .Include(c => c.ContractType)
            .Include(c => c.ThirdParty)
            .Include(c => c.Owner)
            .Where(c => c.ThirdPartyId == thirdPartyId)
            .OrderByDescending(c => c.CreatedAt)
            .ToListAsync(ct);

        return contracts.Select(c => ContractService.MapSummary(c, today)).ToList();
    }

    public async Task<ThirdPartyDto> CreateAsync(CreateThirdPartyRequest request, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.Name) || string.IsNullOrWhiteSpace(request.ICE) || string.IsNullOrWhiteSpace(request.Email))
            throw new BusinessRuleException("Le nom, l'ICE et l'email du tiers sont obligatoires.");

        var ice = request.ICE.Trim();
        if (await _db.ThirdParties.AnyAsync(t => t.ICE == ice, ct))
            throw new ConflictException($"Un tiers avec l'ICE '{ice}' existe déjà.");

        var entity = new ThirdParty
        {
            Name = request.Name.Trim(),
            Type = request.Type,
            ICE = ice,
            Address = request.Address?.Trim(),
            Email = request.Email.Trim(),
            Phone = request.Phone?.Trim(),
            PrimaryContact = request.PrimaryContact?.Trim(),
            IsActive = true
        };

        _db.ThirdParties.Add(entity);
        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(_currentUser.UserId, "ThirdPartyCreated", nameof(ThirdParty), entity.Id, newValue: $"{entity.Name} ({entity.ICE})", ct: ct);

        return new ThirdPartyDto(entity.Id, entity.Name, entity.Type, entity.ICE, entity.Address, entity.Email, entity.Phone, entity.PrimaryContact, entity.IsActive, entity.CreatedAt, 0);
    }

    public async Task<ThirdPartyDto> UpdateAsync(int id, UpdateThirdPartyRequest request, CancellationToken ct = default)
    {
        var entity = await _db.ThirdParties.Include(t => t.Contracts).FirstOrDefaultAsync(t => t.Id == id, ct)
            ?? throw new NotFoundException($"Tiers #{id} introuvable.");

        var ice = request.ICE.Trim();
        if (await _db.ThirdParties.AnyAsync(t => t.ICE == ice && t.Id != id, ct))
            throw new ConflictException($"Un autre tiers utilise déjà l'ICE '{ice}'.");

        entity.Name = request.Name.Trim();
        entity.Type = request.Type;
        entity.ICE = ice;
        entity.Address = request.Address?.Trim();
        entity.Email = request.Email.Trim();
        entity.Phone = request.Phone?.Trim();
        entity.PrimaryContact = request.PrimaryContact?.Trim();
        entity.IsActive = request.IsActive;

        await _db.SaveChangesAsync(ct);
        await _audit.LogAsync(_currentUser.UserId, "ThirdPartyUpdated", nameof(ThirdParty), entity.Id, newValue: entity.Name, ct: ct);

        return new ThirdPartyDto(entity.Id, entity.Name, entity.Type, entity.ICE, entity.Address, entity.Email, entity.Phone, entity.PrimaryContact, entity.IsActive, entity.CreatedAt, entity.Contracts.Count);
    }

    public async Task DeactivateAsync(int id, CancellationToken ct = default)
    {
        var entity = await _db.ThirdParties.FirstOrDefaultAsync(t => t.Id == id, ct)
            ?? throw new NotFoundException($"Tiers #{id} introuvable.");

        entity.IsActive = false;
        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(_currentUser.UserId, "ThirdPartyDeactivated", nameof(ThirdParty), entity.Id, comment: "Désactivation logique (conservation de l'historique contractuel)", ct: ct);
    }
}
