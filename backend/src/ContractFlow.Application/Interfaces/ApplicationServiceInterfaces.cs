using ContractFlow.Application.DTOs;
using ContractFlow.Domain.Enums;

namespace ContractFlow.Application.Interfaces;

public interface IAuthService
{
    Task<LoginResponse> LoginAsync(LoginRequest request, CancellationToken ct = default);
    Task<UserDto> GetCurrentProfileAsync(CancellationToken ct = default);
    Task<UserDto> UpdateProfileAsync(UpdateProfileRequest request, CancellationToken ct = default);
    Task ChangePasswordAsync(ChangePasswordRequest request, CancellationToken ct = default);
}

public interface IUserService
{
    Task<IReadOnlyList<UserDto>> GetAllAsync(CancellationToken ct = default);
    Task<IReadOnlyList<RoleDto>> GetRolesAsync(CancellationToken ct = default);
    Task<UserDto> CreateAsync(CreateUserRequest request, CancellationToken ct = default);
    Task<UserDto> UpdateAsync(int id, UpdateUserRequest request, CancellationToken ct = default);
    Task ToggleActiveAsync(int id, CancellationToken ct = default);
}

public interface IThirdPartyService
{
    Task<IReadOnlyList<ThirdPartyDto>> GetAllAsync(string? search, ThirdPartyType? type, bool includeInactive = true, CancellationToken ct = default);
    Task<ThirdPartyDto> GetByIdAsync(int id, CancellationToken ct = default);
    Task<IReadOnlyList<ContractSummaryDto>> GetContractsAsync(int thirdPartyId, CancellationToken ct = default);
    Task<ThirdPartyDto> CreateAsync(CreateThirdPartyRequest request, CancellationToken ct = default);
    Task<ThirdPartyDto> UpdateAsync(int id, UpdateThirdPartyRequest request, CancellationToken ct = default);
    Task DeactivateAsync(int id, CancellationToken ct = default);
}

public interface IContractService
{
    Task<PagedResult<ContractSummaryDto>> GetPagedAsync(ContractFilterQuery query, CancellationToken ct = default);
    Task<IReadOnlyList<ContractSummaryDto>> GetPendingApprovalsAsync(CancellationToken ct = default);
    Task<IReadOnlyList<ContractSummaryDto>> GetCalendarDeadlinesAsync(DateOnly from, DateOnly to, CancellationToken ct = default);
    Task<ContractDetailDto> GetByIdAsync(int id, CancellationToken ct = default);
    Task<ContractDetailDto> CreateAsync(CreateContractRequest request, CancellationToken ct = default);
    Task<ContractDetailDto> UpdateAsync(int id, UpdateContractRequest request, CancellationToken ct = default);
    Task<ContractDetailDto> DuplicateAsync(int id, CancellationToken ct = default);
    Task<ContractDetailDto> RenewAsync(int id, RenewContractRequest request, CancellationToken ct = default);
    Task<ContractDetailDto> SubmitAsync(int id, WorkflowActionRequest? request, CancellationToken ct = default);
    Task<ContractDetailDto> ApproveAsync(int id, WorkflowActionRequest? request, CancellationToken ct = default);
    Task<ContractDetailDto> RejectAsync(int id, WorkflowActionRequest request, CancellationToken ct = default);
    Task<ContractDetailDto> MarkSignedAsync(int id, WorkflowActionRequest? request, CancellationToken ct = default);
    Task<ContractDetailDto> ArchiveAsync(int id, WorkflowActionRequest? request, CancellationToken ct = default);
    Task<ContractCommentDto> AddCommentAsync(int id, string content, CancellationToken ct = default);
    Task<ContractAmendmentDto> AddAmendmentAsync(int id, CreateAmendmentRequest request, CancellationToken ct = default);
    Task<byte[]> ExportCsvAsync(ContractFilterQuery query, CancellationToken ct = default);
}

public interface IDocumentService
{
    Task<IReadOnlyList<ContractDocumentDto>> GetByContractIdAsync(int contractId, CancellationToken ct = default);
    Task<ContractDocumentDto> UploadAsync(int contractId, Stream content, string fileName, string mimeType, long sizeBytes, DocumentType documentType, CancellationToken ct = default);
    Task<(Stream Content, string FileName, string MimeType)> DownloadAsync(int contractId, int documentId, CancellationToken ct = default);
    Task DeleteAsync(int contractId, int documentId, CancellationToken ct = default);
}

public interface INotificationService
{
    Task<IReadOnlyList<NotificationDto>> GetMyNotificationsAsync(bool unreadOnly = false, CancellationToken ct = default);
    Task MarkAsReadAsync(int id, CancellationToken ct = default);
    Task MarkAllAsReadAsync(CancellationToken ct = default);
}

public interface IAuditService
{
    Task LogAsync(int? userId, string action, string entityName, int entityId, string? oldValue = null, string? newValue = null, string? comment = null, CancellationToken ct = default);
    Task<PagedResult<AuditLogDto>> GetLogsAsync(string? entityName, int? entityId, int page = 1, int pageSize = 25, CancellationToken ct = default);
}

public interface IDashboardService
{
    Task<DashboardStatisticsDto> GetStatisticsAsync(DashboardFilterQuery filter, CancellationToken ct = default);
}

public interface IAdminSettingsService
{
    Task<IReadOnlyList<ContractTypeDto>> GetContractTypesAsync(bool includeInactive = true, CancellationToken ct = default);
    Task<ContractTypeDto> CreateContractTypeAsync(UpsertContractTypeRequest request, CancellationToken ct = default);
    Task<ContractTypeDto> UpdateContractTypeAsync(int id, UpsertContractTypeRequest request, CancellationToken ct = default);
    Task<IReadOnlyList<AlertSettingDto>> GetAlertSettingsAsync(CancellationToken ct = default);
    Task<AlertSettingDto> UpdateAlertSettingAsync(int id, UpdateAlertSettingRequest request, CancellationToken ct = default);
}
