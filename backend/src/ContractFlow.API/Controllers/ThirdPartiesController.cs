using ContractFlow.Application.DTOs;
using ContractFlow.Application.Interfaces;
using ContractFlow.Domain.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ContractFlow.API.Controllers;

[ApiController]
[Authorize]
[Route("api/third-parties")]
public sealed class ThirdPartiesController : ControllerBase
{
    private readonly IThirdPartyService _service;

    public ThirdPartiesController(IThirdPartyService service) => _service = service;

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<ThirdPartyDto>>> GetAll(
        [FromQuery] string? search,
        [FromQuery] ThirdPartyType? type,
        [FromQuery] bool includeInactive = true,
        CancellationToken ct = default) =>
        Ok(await _service.GetAllAsync(search, type, includeInactive, ct));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<ThirdPartyDto>> GetById(int id, CancellationToken ct) =>
        Ok(await _service.GetByIdAsync(id, ct));

    [HttpGet("{id:int}/contracts")]
    public async Task<ActionResult<IReadOnlyList<ContractSummaryDto>>> GetContracts(int id, CancellationToken ct) =>
        Ok(await _service.GetContractsAsync(id, ct));

    [Authorize(Roles = $"{RoleNames.Admin},{RoleNames.Gestionnaire}")]
    [HttpPost]
    public async Task<ActionResult<ThirdPartyDto>> Create([FromBody] CreateThirdPartyRequest request, CancellationToken ct)
    {
        var created = await _service.CreateAsync(request, ct);
        return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
    }

    [Authorize(Roles = $"{RoleNames.Admin},{RoleNames.Gestionnaire}")]
    [HttpPut("{id:int}")]
    public async Task<ActionResult<ThirdPartyDto>> Update(int id, [FromBody] UpdateThirdPartyRequest request, CancellationToken ct) =>
        Ok(await _service.UpdateAsync(id, request, ct));

    [Authorize(Roles = $"{RoleNames.Admin},{RoleNames.Gestionnaire}")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Deactivate(int id, CancellationToken ct)
    {
        await _service.DeactivateAsync(id, ct);
        return NoContent();
    }
}
