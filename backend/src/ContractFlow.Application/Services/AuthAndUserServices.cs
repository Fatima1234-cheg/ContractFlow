using ContractFlow.Application.DTOs;
using ContractFlow.Application.Interfaces;
using ContractFlow.Domain.Entities;
using ContractFlow.Domain.Enums;
using ContractFlow.Domain.Exceptions;
using ContractFlow.Domain.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace ContractFlow.Application.Services;

public sealed class AuthService : IAuthService
{
    private readonly IApplicationDbContext _db;
    private readonly IPasswordHasher _hasher;
    private readonly IJwtTokenGenerator _jwt;
    private readonly ICurrentUserService _currentUser;
    private readonly IAuditService _audit;

    public AuthService(
        IApplicationDbContext db,
        IPasswordHasher hasher,
        IJwtTokenGenerator jwt,
        ICurrentUserService currentUser,
        IAuditService audit)
    {
        _db = db;
        _hasher = hasher;
        _jwt = jwt;
        _currentUser = currentUser;
        _audit = audit;
    }

    public async Task<LoginResponse> LoginAsync(LoginRequest request, CancellationToken ct = default)
    {
        var email = request.Email.Trim().ToLowerInvariant();
        var user = await _db.Users
            .Include(u => u.Role)
            .FirstOrDefaultAsync(u => u.Email.ToLower() == email, ct);

        if (user is null || !_hasher.Verify(request.Password, user.PasswordHash))
            throw new UnauthorizedDomainException("Email ou mot de passe incorrect.");

        if (!user.IsActive)
            throw new ForbiddenException("Ce compte utilisateur est désactivé. Contactez l'administrateur.");

        var token = _jwt.GenerateToken(user.Id, user.Email, user.FullName, user.Role.Name);
        await _audit.LogAsync(user.Id, "UserLogin", nameof(User), user.Id, comment: "Connexion réussie", ct: ct);

        return new LoginResponse(token, MapUser(user));
    }

    public async Task<UserDto> GetCurrentProfileAsync(CancellationToken ct = default)
    {
        var userId = _currentUser.UserId ?? throw new UnauthorizedDomainException("Utilisateur non authentifié.");
        var user = await _db.Users.Include(u => u.Role).FirstOrDefaultAsync(u => u.Id == userId, ct)
            ?? throw new NotFoundException("Profil utilisateur introuvable.");
        return MapUser(user);
    }

    public async Task<UserDto> UpdateProfileAsync(UpdateProfileRequest request, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.FullName))
            throw new BusinessRuleException("Le nom complet est obligatoire.");

        var userId = _currentUser.UserId ?? throw new UnauthorizedDomainException("Utilisateur non authentifié.");
        var user = await _db.Users.Include(u => u.Role).FirstOrDefaultAsync(u => u.Id == userId, ct)
            ?? throw new NotFoundException("Utilisateur introuvable.");

        user.FullName = request.FullName.Trim();
        user.Department = request.Department?.Trim();
        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(userId, "ProfileUpdated", nameof(User), user.Id, ct: ct);
        return MapUser(user);
    }

    public async Task ChangePasswordAsync(ChangePasswordRequest request, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.NewPassword) || request.NewPassword.Length < 6)
            throw new BusinessRuleException("Le nouveau mot de passe doit contenir au moins 6 caractères.");

        var userId = _currentUser.UserId ?? throw new UnauthorizedDomainException("Utilisateur non authentifié.");
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct)
            ?? throw new NotFoundException("Utilisateur introuvable.");

        if (!_hasher.Verify(request.CurrentPassword, user.PasswordHash))
            throw new BusinessRuleException("Le mot de passe actuel est incorrect.");

        user.PasswordHash = _hasher.Hash(request.NewPassword);
        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(userId, "PasswordChanged", nameof(User), user.Id, ct: ct);
    }

    internal static UserDto MapUser(User u) =>
        new(u.Id, u.FullName, u.Email, u.Role.Name, u.RoleId, u.Department, u.IsActive, u.CreatedAt);
}

public sealed class UserService : IUserService
{
    private readonly IApplicationDbContext _db;
    private readonly IPasswordHasher _hasher;
    private readonly ICurrentUserService _currentUser;
    private readonly IAuditService _audit;

    public UserService(IApplicationDbContext db, IPasswordHasher hasher, ICurrentUserService currentUser, IAuditService audit)
    {
        _db = db;
        _hasher = hasher;
        _currentUser = currentUser;
        _audit = audit;
    }

    public async Task<IReadOnlyList<UserDto>> GetAllAsync(CancellationToken ct = default) =>
        await _db.Users
            .Include(u => u.Role)
            .OrderBy(u => u.FullName)
            .Select(u => new UserDto(u.Id, u.FullName, u.Email, u.Role.Name, u.RoleId, u.Department, u.IsActive, u.CreatedAt))
            .ToListAsync(ct);

    public async Task<IReadOnlyList<RoleDto>> GetRolesAsync(CancellationToken ct = default) =>
        await _db.Roles
            .OrderBy(r => r.Id)
            .Select(r => new RoleDto(r.Id, r.Name, r.Description))
            .ToListAsync(ct);

    public async Task<UserDto> CreateAsync(CreateUserRequest request, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.FullName) || string.IsNullOrWhiteSpace(request.Email))
            throw new BusinessRuleException("Le nom complet et l'email sont obligatoires.");

        if (string.IsNullOrWhiteSpace(request.Password) || request.Password.Length < 6)
            throw new BusinessRuleException("Le mot de passe doit contenir au moins 6 caractères.");

        var normalizedEmail = request.Email.Trim().ToLowerInvariant();
        if (await _db.Users.AnyAsync(u => u.Email.ToLower() == normalizedEmail, ct))
            throw new ConflictException($"L'email '{normalizedEmail}' est déjà utilisé.");

        var role = await _db.Roles.FirstOrDefaultAsync(r => r.Id == request.RoleId, ct)
            ?? throw new NotFoundException("Rôle introuvable.");

        var user = new User
        {
            FullName = request.FullName.Trim(),
            Email = normalizedEmail,
            PasswordHash = _hasher.Hash(request.Password),
            RoleId = role.Id,
            Department = request.Department?.Trim(),
            IsActive = true
        };

        _db.Users.Add(user);
        await _db.SaveChangesAsync(ct);
        user.Role = role;

        await _audit.LogAsync(_currentUser.UserId, "UserCreated", nameof(User), user.Id, newValue: $"{user.Email} ({role.Name})", ct: ct);
        return AuthService.MapUser(user);
    }

    public async Task<UserDto> UpdateAsync(int id, UpdateUserRequest request, CancellationToken ct = default)
    {
        var user = await _db.Users.Include(u => u.Role).FirstOrDefaultAsync(u => u.Id == id, ct)
            ?? throw new NotFoundException("Utilisateur introuvable.");

        var role = await _db.Roles.FirstOrDefaultAsync(r => r.Id == request.RoleId, ct)
            ?? throw new NotFoundException("Rôle introuvable.");

        if (user.Id == _currentUser.UserId && !request.IsActive)
            throw new BusinessRuleException("Vous ne pouvez pas désactiver votre propre compte.");

        var oldSummary = $"{user.FullName} | {user.Role.Name} | Active={user.IsActive}";
        user.FullName = request.FullName.Trim();
        user.RoleId = role.Id;
        user.Role = role;
        user.Department = request.Department?.Trim();
        user.IsActive = request.IsActive;

        await _db.SaveChangesAsync(ct);

        var newSummary = $"{user.FullName} | {role.Name} | Active={user.IsActive}";
        await _audit.LogAsync(_currentUser.UserId, "UserUpdated", nameof(User), user.Id, oldSummary, newSummary, ct: ct);

        return AuthService.MapUser(user);
    }

    public async Task ToggleActiveAsync(int id, CancellationToken ct = default)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == id, ct)
            ?? throw new NotFoundException("Utilisateur introuvable.");

        if (user.Id == _currentUser.UserId && user.IsActive)
            throw new BusinessRuleException("Vous ne pouvez pas désactiver votre propre compte.");

        user.IsActive = !user.IsActive;
        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(_currentUser.UserId, user.IsActive ? "UserActivated" : "UserDeactivated", nameof(User), user.Id, ct: ct);
    }
}
