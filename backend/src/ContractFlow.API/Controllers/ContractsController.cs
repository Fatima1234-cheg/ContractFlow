using ContractFlow.Application.DTOs;
using ContractFlow.Application.Interfaces;
using ContractFlow.Domain.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ContractFlow.API.Controllers;

[ApiController]
[Authorize]
[Route("api/[controller]")]
public sealed class ContractsController : ControllerBase
{
    private readonly IContractService _contracts;

    public ContractsController(IContractService contracts) => _contracts = contracts;

    [HttpGet]
    public async Task<ActionResult<PagedResult<ContractSummaryDto>>> GetPaged([FromQuery] ContractFilterQuery query, CancellationToken ct) =>
        Ok(await _contracts.GetPagedAsync(query, ct));

    [Authorize(Roles = $"{RoleNames.Admin},{RoleNames.Manager}")]
    [HttpGet("pending-approvals")]
    public async Task<ActionResult<IReadOnlyList<ContractSummaryDto>>> GetPendingApprovals(CancellationToken ct) =>
        Ok(await _contracts.GetPendingApprovalsAsync(ct));

    [HttpGet("calendar")]
    public async Task<ActionResult<IReadOnlyList<ContractSummaryDto>>> GetCalendar(
        [FromQuery] DateOnly? from,
        [FromQuery] DateOnly? to,
        CancellationToken ct)
    {
        var start = from ?? DateOnly.FromDateTime(DateTime.UtcNow.AddMonths(-1));
        var end = to ?? DateOnly.FromDateTime(DateTime.UtcNow.AddMonths(3));
        return Ok(await _contracts.GetCalendarDeadlinesAsync(start, end, ct));
    }

    [HttpGet("export")]
    public async Task<IActionResult> ExportCsv([FromQuery] ContractFilterQuery query, CancellationToken ct)
    {
        var bytes = await _contracts.ExportCsvAsync(query, ct);
        return File(bytes, "text/csv; charset=utf-8", $"contracts-export-{DateTime.UtcNow:yyyyMMdd}.csv");
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<ContractDetailDto>> GetById(int id, CancellationToken ct) =>
        Ok(await _contracts.GetByIdAsync(id, ct));

    [Authorize(Roles = $"{RoleNames.Admin},{RoleNames.Gestionnaire}")]
    [HttpPost]
    public async Task<ActionResult<ContractDetailDto>> Create([FromBody] CreateContractRequest request, CancellationToken ct)
    {
        var created = await _contracts.CreateAsync(request, ct);
        return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
    }

    [Authorize(Roles = $"{RoleNames.Admin},{RoleNames.Gestionnaire}")]
    [HttpPut("{id:int}")]
    public async Task<ActionResult<ContractDetailDto>> Update(int id, [FromBody] UpdateContractRequest request, CancellationToken ct) =>
        Ok(await _contracts.UpdateAsync(id, request, ct));

    [Authorize(Roles = $"{RoleNames.Admin},{RoleNames.Gestionnaire}")]
    [HttpPost("{id:int}/duplicate")]
    public async Task<ActionResult<ContractDetailDto>> Duplicate(int id, CancellationToken ct) =>
        Ok(await _contracts.DuplicateAsync(id, ct));

    [Authorize(Roles = $"{RoleNames.Admin},{RoleNames.Gestionnaire}")]
    [HttpPost("{id:int}/renew")]
    public async Task<ActionResult<ContractDetailDto>> Renew(int id, [FromBody] RenewContractRequest request, CancellationToken ct) =>
        Ok(await _contracts.RenewAsync(id, request, ct));

    [Authorize(Roles = $"{RoleNames.Admin},{RoleNames.Gestionnaire}")]
    [HttpPost("{id:int}/submit")]
    public async Task<ActionResult<ContractDetailDto>> Submit(int id, [FromBody] WorkflowActionRequest? request, CancellationToken ct) =>
        Ok(await _contracts.SubmitAsync(id, request, ct));

    [Authorize(Roles = $"{RoleNames.Admin},{RoleNames.Manager}")]
    [HttpPost("{id:int}/approve")]
    public async Task<ActionResult<ContractDetailDto>> Approve(int id, [FromBody] WorkflowActionRequest? request, CancellationToken ct) =>
        Ok(await _contracts.ApproveAsync(id, request, ct));

    [Authorize(Roles = $"{RoleNames.Admin},{RoleNames.Manager}")]
    [HttpPost("{id:int}/reject")]
    public async Task<ActionResult<ContractDetailDto>> Reject(int id, [FromBody] WorkflowActionRequest request, CancellationToken ct) =>
        Ok(await _contracts.RejectAsync(id, request, ct));

    [Authorize(Roles = $"{RoleNames.Admin},{RoleNames.Gestionnaire}")]
    [HttpPost("{id:int}/sign")]
    public async Task<ActionResult<ContractDetailDto>> MarkSigned(int id, [FromBody] WorkflowActionRequest? request, CancellationToken ct) =>
        Ok(await _contracts.MarkSignedAsync(id, request, ct));

    [Authorize(Roles = $"{RoleNames.Admin},{RoleNames.Gestionnaire}")]
    [HttpPost("{id:int}/archive")]
    public async Task<ActionResult<ContractDetailDto>> Archive(int id, [FromBody] WorkflowActionRequest? request, CancellationToken ct) =>
        Ok(await _contracts.ArchiveAsync(id, request, ct));

    [Authorize(Roles = $"{RoleNames.Admin},{RoleNames.Manager},{RoleNames.Gestionnaire}")]
    [HttpPost("{id:int}/comments")]
    public async Task<ActionResult<ContractCommentDto>> AddComment(int id, [FromBody] WorkflowActionRequest request, CancellationToken ct) =>
        Ok(await _contracts.AddCommentAsync(id, request.Comment ?? string.Empty, ct));

    [Authorize(Roles = $"{RoleNames.Admin},{RoleNames.Gestionnaire}")]
    [HttpPost("{id:int}/amendments")]
    public async Task<ActionResult<ContractAmendmentDto>> AddAmendment(int id, [FromBody] CreateAmendmentRequest request, CancellationToken ct) =>
        Ok(await _contracts.AddAmendmentAsync(id, request, ct));
}
