using ContractFlow.Application.DTOs;
using ContractFlow.Application.Interfaces;
using ContractFlow.Domain.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ContractFlow.API.Controllers;

[ApiController]
[Authorize]
[Route("api/contracts/{contractId:int}/documents")]
public sealed class DocumentsController : ControllerBase
{
    private readonly IDocumentService _documents;

    public DocumentsController(IDocumentService documents) => _documents = documents;

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<ContractDocumentDto>>> GetByContract(int contractId, CancellationToken ct) =>
        Ok(await _documents.GetByContractIdAsync(contractId, ct));

    [Authorize(Roles = $"{RoleNames.Admin},{RoleNames.Gestionnaire}")]
    [HttpPost]
    [RequestSizeLimit(12 * 1024 * 1024)]
    public async Task<ActionResult<ContractDocumentDto>> Upload(
        int contractId,
        IFormFile file,
        [FromForm] DocumentType documentType = DocumentType.ContractPdf,
        CancellationToken ct = default)
    {
        if (file is null || file.Length == 0)
            return BadRequest(new { statusCode = 400, message = "Veuillez sélectionner un fichier valide." });

        await using var stream = file.OpenReadStream();
        var result = await _documents.UploadAsync(contractId, stream, file.FileName, file.ContentType, file.Length, documentType, ct);
        return Ok(result);
    }

    [HttpGet("{documentId:int}/download")]
    public async Task<IActionResult> Download(int contractId, int documentId, [FromQuery] bool inline = false, CancellationToken ct = default)
    {
        var (stream, fileName, mimeType) = await _documents.DownloadAsync(contractId, documentId, ct);
        if (inline)
        {
            Response.Headers.ContentDisposition = $"inline; filename=\"{fileName}\"";
            return File(stream, mimeType);
        }
        return File(stream, mimeType, fileName);
    }

    [Authorize(Roles = $"{RoleNames.Admin},{RoleNames.Gestionnaire}")]
    [HttpDelete("{documentId:int}")]
    public async Task<IActionResult> Delete(int contractId, int documentId, CancellationToken ct)
    {
        await _documents.DeleteAsync(contractId, documentId, ct);
        return NoContent();
    }
}
