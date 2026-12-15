using ContractFlow.Domain.Enums;

namespace ContractFlow.Application.DTOs;

public record ThirdPartyDto(
    int Id,
    string Name,
    ThirdPartyType Type,
    string ICE,
    string? Address,
    string Email,
    string? Phone,
    string? PrimaryContact,
    bool IsActive,
    DateTime CreatedAt,
    int ContractCount);

public record CreateThirdPartyRequest(
    string Name,
    ThirdPartyType Type,
    string ICE,
    string? Address,
    string Email,
    string? Phone,
    string? PrimaryContact);

public record UpdateThirdPartyRequest(
    string Name,
    ThirdPartyType Type,
    string ICE,
    string? Address,
    string Email,
    string? Phone,
    string? PrimaryContact,
    bool IsActive);

public record ContractSummaryDto(
    int Id,
    string Reference,
    string Title,
    int ContractTypeId,
    string ContractTypeName,
    int ThirdPartyId,
    string ThirdPartyName,
    int OwnerId,
    string OwnerName,
    DateOnly StartDate,
    DateOnly EndDate,
    decimal Amount,
    string Currency,
    ContractStatus Status,
    int CurrentVersion,
    bool IsExpired,
    bool IsExpiringSoon,
    int DaysRemaining,
    DateTime UpdatedAt);

public record ContractDetailDto(
    int Id,
    string Reference,
    string Title,
    int ContractTypeId,
    string ContractTypeName,
    int ThirdPartyId,
    string ThirdPartyName,
    string ThirdPartyICE,
    string ThirdPartyEmail,
    int OwnerId,
    string OwnerName,
    int? ParentContractId,
    string? ParentContractReference,
    DateOnly StartDate,
    DateOnly EndDate,
    decimal Amount,
    string Currency,
    string? Description,
    ContractStatus Status,
    int CurrentVersion,
    bool IsExpired,
    bool IsExpiringSoon,
    int DaysRemaining,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    IReadOnlyList<ContractVersionDto> Versions,
    IReadOnlyList<ContractDocumentDto> Documents,
    IReadOnlyList<ApprovalHistoryDto> ApprovalHistories,
    IReadOnlyList<ContractCommentDto> Comments,
    IReadOnlyList<ContractAmendmentDto> Amendments);

public record CreateContractRequest(
    string? Reference,
    string Title,
    int ContractTypeId,
    int ThirdPartyId,
    int? OwnerId,
    DateOnly StartDate,
    DateOnly EndDate,
    decimal Amount,
    string Currency,
    string? Description);

public record UpdateContractRequest(
    string Title,
    int ContractTypeId,
    int ThirdPartyId,
    int? OwnerId,
    DateOnly StartDate,
    DateOnly EndDate,
    decimal Amount,
    string Currency,
    string? Description,
    string? ChangeSummary);

public record RenewContractRequest(
    string? NewReference,
    DateOnly NewStartDate,
    DateOnly NewEndDate,
    decimal NewAmount,
    string? Description);

public record WorkflowActionRequest(string? Comment);

public record CreateAmendmentRequest(
    string? Reference,
    string Title,
    string Description,
    decimal? NewAmount,
    DateOnly? NewEndDate);

public record ContractVersionDto(
    int Id,
    int VersionNumber,
    string Title,
    decimal Amount,
    DateOnly StartDate,
    DateOnly EndDate,
    string? Description,
    string? ChangeSummary,
    string CreatedByName,
    DateTime CreatedAt);

public record ContractDocumentDto(
    int Id,
    string FileName,
    string MimeType,
    long SizeBytes,
    DocumentType DocumentType,
    int VersionNumber,
    string UploadedByName,
    DateTime UploadedAt);

public record ApprovalHistoryDto(
    int Id,
    string UserName,
    string UserRole,
    ApprovalDecision Decision,
    string? Comment,
    DateTime CreatedAt);

public record ContractCommentDto(
    int Id,
    int UserId,
    string UserName,
    string UserRole,
    string Content,
    DateTime CreatedAt);

public record ContractAmendmentDto(
    int Id,
    string Reference,
    string Title,
    string Description,
    decimal? NewAmount,
    DateOnly? NewEndDate,
    string CreatedByName,
    DateTime CreatedAt);

public record PagedResult<T>(IReadOnlyList<T> Items, int TotalCount, int Page, int PageSize);

public record ContractFilterQuery(
    string? Search,
    ContractStatus? Status,
    int? ContractTypeId,
    int? ThirdPartyId,
    bool? ExpiringSoonOnly,
    bool? ExpiredOnly,
    DateOnly? FromDate,
    DateOnly? ToDate,
    int Page = 1,
    int PageSize = 15);
