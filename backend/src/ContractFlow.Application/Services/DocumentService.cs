using ContractFlow.Application.DTOs;
using ContractFlow.Application.Interfaces;
using ContractFlow.Domain.Entities;
using ContractFlow.Domain.Enums;
using ContractFlow.Domain.Exceptions;
using ContractFlow.Domain.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace ContractFlow.Application.Services;

public sealed class DocumentService : IDocumentService
{
    private const long MaxFileSizeBytes = 10 * 1024 * 1024; // 10 MB
    private static readonly HashSet<string> AllowedExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".pdf", ".docx", ".doc", ".png", ".jpg", ".jpeg"
    };

    private readonly IApplicationDbContext _db;
    private readonly IFileStorageService _storage;
    private readonly ICurrentUserService _currentUser;
    private readonly IAuditService _audit;

    public DocumentService(
        IApplicationDbContext db,
        IFileStorageService storage,
        ICurrentUserService currentUser,
        IAuditService audit)
    {
        _db = db;
        _storage = storage;
        _currentUser = currentUser;
        _audit = audit;
    }

    public async Task<IReadOnlyList<ContractDocumentDto>> GetByContractIdAsync(int contractId, CancellationToken ct = default)
    {
        if (!await _db.Contracts.AnyAsync(c => c.Id == contractId, ct))
            throw new NotFoundException($"Contrat #{contractId} introuvable.");

        return await _db.ContractDocuments
            .AsNoTracking()
            .Include(d => d.UploadedBy)
            .Where(d => d.ContractId == contractId)
            .OrderByDescending(d => d.UploadedAt)
            .Select(d => new ContractDocumentDto(
                d.Id, d.FileName, d.MimeType, d.SizeBytes, d.DocumentType, d.VersionNumber, d.UploadedBy.FullName, d.UploadedAt))
            .ToListAsync(ct);
    }

    public async Task<ContractDocumentDto> UploadAsync(
        int contractId, Stream content, string fileName, string mimeType, long sizeBytes, DocumentType documentType, CancellationToken ct = default)
    {
        var currentUserId = _currentUser.UserId ?? throw new UnauthorizedDomainException("Utilisateur non authentifié.");
        var contract = await _db.Contracts.FirstOrDefaultAsync(c => c.Id == contractId, ct)
            ?? throw new NotFoundException($"Contrat #{contractId} introuvable.");

        if (contract.Status == ContractStatus.Archived)
            throw new BusinessRuleException("Impossible d'ajouter un document sur un contrat archivé.");

        if (sizeBytes <= 0 || sizeBytes > MaxFileSizeBytes)
            throw new BusinessRuleException("La taille du fichier doit être comprise entre 1 octet et 10 Mo.");

        var ext = Path.GetExtension(fileName);
        if (string.IsNullOrEmpty(ext) || !AllowedExtensions.Contains(ext))
            throw new BusinessRuleException("Format de fichier non autorisé. Formats acceptés : PDF, DOC, DOCX, PNG, JPG.");

        if (documentType == DocumentType.SignedContract && contract.Status != ContractStatus.Approved && contract.Status != ContractStatus.Signed)
            throw new BusinessRuleException("Une version signée ne peut être déposée que sur un contrat approuvé.");

        var safeFileName = Path.GetFileName(fileName);
        var (storedName, savedSize) = await _storage.SaveFileAsync(content, safeFileName, ct);

        var doc = new ContractDocument
        {
            ContractId = contractId,
            FileName = safeFileName,
            StoredFileName = storedName,
            MimeType = string.IsNullOrWhiteSpace(mimeType) ? "application/octet-stream" : mimeType,
            SizeBytes = savedSize,
            DocumentType = documentType,
            VersionNumber = contract.CurrentVersion,
            UploadedById = currentUserId
        };

        _db.ContractDocuments.Add(doc);

        // Business Rule: If main contract document changes after Approval, invalidate approval and require re-validation
        var revalidationTriggered = false;
        if (contract.Status == ContractStatus.Approved && documentType == DocumentType.ContractPdf)
        {
            contract.Status = ContractStatus.Draft;
            contract.UpdatedAt = DateTime.UtcNow;
            revalidationTriggered = true;
        }
        else if (documentType == DocumentType.SignedContract && contract.Status == ContractStatus.Approved)
        {
            contract.Status = ContractStatus.Signed;
            contract.UpdatedAt = DateTime.UtcNow;
            _db.ApprovalHistories.Add(new ApprovalHistory
            {
                ContractId = contract.Id,
                UserId = currentUserId,
                Decision = ApprovalDecision.Signed,
                Comment = $"Dépôt du document signé : {safeFileName}"
            });
        }

        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(
            currentUserId,
            "DocumentUploaded",
            nameof(Contract),
            contractId,
            newValue: $"{safeFileName} ({documentType})",
            comment: revalidationTriggered ? "Nouveau PDF principal sur contrat approuvé -> retour en brouillon pour revalidation" : null,
            ct: ct);

        var uploader = await _db.Users.FirstAsync(u => u.Id == currentUserId, ct);
        return new ContractDocumentDto(doc.Id, doc.FileName, doc.MimeType, doc.SizeBytes, doc.DocumentType, doc.VersionNumber, uploader.FullName, doc.UploadedAt);
    }

    public async Task<(Stream Content, string FileName, string MimeType)> DownloadAsync(int contractId, int documentId, CancellationToken ct = default)
    {
        var doc = await _db.ContractDocuments
            .AsNoTracking()
            .FirstOrDefaultAsync(d => d.Id == documentId && d.ContractId == contractId, ct)
            ?? throw new NotFoundException("Document introuvable.");

        var stream = await _storage.OpenReadAsync(doc.StoredFileName, ct);
        return (stream, doc.FileName, doc.MimeType);
    }

    public async Task DeleteAsync(int contractId, int documentId, CancellationToken ct = default)
    {
        var currentUserId = _currentUser.UserId ?? throw new UnauthorizedDomainException("Utilisateur non authentifié.");
        var contract = await _db.Contracts.FirstOrDefaultAsync(c => c.Id == contractId, ct)
            ?? throw new NotFoundException($"Contrat #{contractId} introuvable.");

        if (contract.Status == ContractStatus.Signed || contract.Status == ContractStatus.Archived)
            throw new BusinessRuleException("Les documents d'un contrat signé ou archivé ne peuvent pas être supprimés.");

        var doc = await _db.ContractDocuments.FirstOrDefaultAsync(d => d.Id == documentId && d.ContractId == contractId, ct)
            ?? throw new NotFoundException("Document introuvable.");

        _db.ContractDocuments.Remove(doc);
        await _db.SaveChangesAsync(ct);
        await _storage.DeleteAsync(doc.StoredFileName, ct);

        await _audit.LogAsync(currentUserId, "DocumentDeleted", nameof(Contract), contractId, oldValue: doc.FileName, ct: ct);
    }
}
