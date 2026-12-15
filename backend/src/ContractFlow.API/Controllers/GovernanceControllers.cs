using ContractFlow.Application.DTOs;
using ContractFlow.Application.Interfaces;
using ContractFlow.Domain.Enums;
using ContractFlow.Infrastructure.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ContractFlow.API.Controllers;

[ApiController]
[Authorize]
[Route("api/[controller]")]
public sealed class NotificationsController : ControllerBase
{
    private readonly INotificationService _notifications;

    public NotificationsController(INotificationService notifications) => _notifications = notifications;

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<NotificationDto>>> GetMine([FromQuery] bool unreadOnly = false, CancellationToken ct = default) =>
        Ok(await _notifications.GetMyNotificationsAsync(unreadOnly, ct));

    [HttpPut("{id:int}/read")]
    public async Task<IActionResult> MarkRead(int id, CancellationToken ct)
    {
        await _notifications.MarkAsReadAsync(id, ct);
        return NoContent();
    }

    [HttpPut("read-all")]
    public async Task<IActionResult> MarkAllRead(CancellationToken ct)
    {
        await _notifications.MarkAllAsReadAsync(ct);
        return NoContent();
    }
}

[ApiController]
[Authorize]
[Route("api/[controller]")]
public sealed class DashboardController : ControllerBase
{
    private readonly IDashboardService _dashboard;

    public DashboardController(IDashboardService dashboard) => _dashboard = dashboard;

    [HttpGet("statistics")]
    public async Task<ActionResult<DashboardStatisticsDto>> GetStatistics([FromQuery] DashboardFilterQuery filter, CancellationToken ct) =>
        Ok(await _dashboard.GetStatisticsAsync(filter, ct));
}

[ApiController]
[Authorize]
[Route("api/[controller]")]
public sealed class AdminController : ControllerBase
{
    private readonly IAdminSettingsService _settings;
    private readonly IAuditService _audit;
    private readonly IServiceScopeFactory _scopeFactory;

    public AdminController(IAdminSettingsService settings, IAuditService audit, IServiceScopeFactory scopeFactory)
    {
        _settings = settings;
        _audit = audit;
        _scopeFactory = scopeFactory;
    }

    [HttpGet("contract-types")]
    public async Task<ActionResult<IReadOnlyList<ContractTypeDto>>> GetContractTypes([FromQuery] bool includeInactive = true, CancellationToken ct = default) =>
        Ok(await _settings.GetContractTypesAsync(includeInactive, ct));

    [Authorize(Roles = RoleNames.Admin)]
    [HttpPost("contract-types")]
    public async Task<ActionResult<ContractTypeDto>> CreateContractType([FromBody] UpsertContractTypeRequest request, CancellationToken ct) =>
        Ok(await _settings.CreateContractTypeAsync(request, ct));

    [Authorize(Roles = RoleNames.Admin)]
    [HttpPut("contract-types/{id:int}")]
    public async Task<ActionResult<ContractTypeDto>> UpdateContractType(int id, [FromBody] UpsertContractTypeRequest request, CancellationToken ct) =>
        Ok(await _settings.UpdateContractTypeAsync(id, request, ct));

    [Authorize(Roles = RoleNames.Admin)]
    [HttpGet("alert-settings")]
    public async Task<ActionResult<IReadOnlyList<AlertSettingDto>>> GetAlertSettings(CancellationToken ct) =>
        Ok(await _settings.GetAlertSettingsAsync(ct));

    [Authorize(Roles = RoleNames.Admin)]
    [HttpPut("alert-settings/{id:int}")]
    public async Task<ActionResult<AlertSettingDto>> UpdateAlertSetting(int id, [FromBody] UpdateAlertSettingRequest request, CancellationToken ct) =>
        Ok(await _settings.UpdateAlertSettingAsync(id, request, ct));

    [Authorize(Roles = $"{RoleNames.Admin},{RoleNames.Manager}")]
    [HttpGet("audit-logs")]
    public async Task<ActionResult<PagedResult<AuditLogDto>>> GetAuditLogs(
        [FromQuery] string? entityName,
        [FromQuery] int? entityId,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 25,
        CancellationToken ct = default) =>
        Ok(await _audit.GetLogsAsync(entityName, entityId, page, pageSize, ct));

    [Authorize(Roles = RoleNames.Admin)]
    [HttpPost("run-expiration-check")]
    public async Task<IActionResult> TriggerExpirationCheck(CancellationToken ct)
    {
        var monitor = new ContractExpirationMonitorService(
            _scopeFactory,
            HttpContext.RequestServices.GetRequiredService<ILogger<ContractExpirationMonitorService>>());
        await monitor.CheckExpirationsAsync(ct);
        return Ok(new { message = "Vérification des échéances exécutée avec succès." });
    }
}
