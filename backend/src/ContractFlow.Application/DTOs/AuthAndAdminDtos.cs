namespace ContractFlow.Application.DTOs;

public record LoginRequest(string Email, string Password);
public record LoginResponse(string Token, UserDto User);
public record ChangePasswordRequest(string CurrentPassword, string NewPassword);
public record UpdateProfileRequest(string FullName, string? Department);

public record UserDto(
    int Id,
    string FullName,
    string Email,
    string Role,
    int RoleId,
    string? Department,
    bool IsActive,
    DateTime CreatedAt);

public record CreateUserRequest(
    string FullName,
    string Email,
    string Password,
    int RoleId,
    string? Department);

public record UpdateUserRequest(
    string FullName,
    int RoleId,
    string? Department,
    bool IsActive);

public record RoleDto(int Id, string Name, string? Description);

public record ContractTypeDto(int Id, string Name, string? Description, bool IsActive);
public record UpsertContractTypeRequest(string Name, string? Description, bool IsActive);

public record AlertSettingDto(int Id, int DaysBeforeExpiration, string Label, bool IsEnabled, bool NotifyOwner, bool NotifyManagers);
public record UpdateAlertSettingRequest(string Label, bool IsEnabled, bool NotifyOwner, bool NotifyManagers);
