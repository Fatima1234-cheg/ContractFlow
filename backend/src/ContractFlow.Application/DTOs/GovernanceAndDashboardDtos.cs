namespace ContractFlow.Application.DTOs;

public record NotificationDto(
    int Id,
    int? ContractId,
    string? ContractReference,
    string Title,
    string Message,
    string AlertType,
    int? ThresholdDays,
    bool IsRead,
    DateTime CreatedAt);

public record AuditLogDto(
    int Id,
    int? UserId,
    string UserName,
    string Action,
    string EntityName,
    int EntityId,
    string? OldValue,
    string? NewValue,
    string? Comment,
    DateTime CreatedAt);

public record DashboardFilterQuery(
    DateOnly? FromDate,
    DateOnly? ToDate,
    int? ContractTypeId,
    int? ThirdPartyId,
    Domain.Enums.ContractStatus? Status);

public record StatusCountDto(string Status, int Count, decimal TotalAmount);
public record TypeCountDto(string TypeName, int Count, decimal TotalAmount);
public record MonthlyCountDto(string Month, int Count, decimal TotalAmount);
public record UpcomingDeadlineDto(int Id, string Reference, string Title, string ThirdPartyName, DateOnly EndDate, int DaysRemaining, decimal Amount, string Currency, string Status);

public record DashboardStatisticsDto(
    int TotalContracts,
    int ActiveContracts,
    int PendingApprovalContracts,
    int ExpiringSoonContracts,
    int ExpiredContracts,
    decimal TotalPortfolioAmount,
    IReadOnlyList<StatusCountDto> ByStatus,
    IReadOnlyList<TypeCountDto> ByType,
    IReadOnlyList<MonthlyCountDto> MonthlyEvolution,
    IReadOnlyList<MonthlyCountDto> UpcomingDeadlinesByMonth,
    IReadOnlyList<UpcomingDeadlineDto> UrgentContracts);
