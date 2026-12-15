using ContractFlow.Domain.Enums;

namespace ContractFlow.Domain.Entities;

public class Contract
{
    public int Id { get; set; }
    public string Reference { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;

    public int ContractTypeId { get; set; }
    public ContractType ContractType { get; set; } = null!;

    public int ThirdPartyId { get; set; }
    public ThirdParty ThirdParty { get; set; } = null!;

    public int OwnerId { get; set; }
    public User Owner { get; set; } = null!;

    public int? ParentContractId { get; set; }
    public Contract? ParentContract { get; set; }

    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public decimal Amount { get; set; }
    public string Currency { get; set; } = "MAD";
    public string? Description { get; set; }
    public ContractStatus Status { get; set; } = ContractStatus.Draft;
    public int CurrentVersion { get; set; } = 1;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public ICollection<ContractVersion> Versions { get; set; } = new List<ContractVersion>();
    public ICollection<ContractDocument> Documents { get; set; } = new List<ContractDocument>();
    public ICollection<ApprovalHistory> ApprovalHistories { get; set; } = new List<ApprovalHistory>();
    public ICollection<ContractComment> Comments { get; set; } = new List<ContractComment>();
    public ICollection<ContractAmendment> Amendments { get; set; } = new List<ContractAmendment>();

    public bool IsExpired(DateOnly today) =>
        Status != ContractStatus.Archived && EndDate < today;

    public int DaysUntilExpiration(DateOnly today) =>
        EndDate.DayNumber - today.DayNumber;

    public bool IsExpiringSoon(DateOnly today, int thresholdDays = 30)
    {
        if (Status == ContractStatus.Archived) return false;
        var days = DaysUntilExpiration(today);
        return days >= 0 && days <= thresholdDays;
    }
}

public class ContractVersion
{
    public int Id { get; set; }
    public int ContractId { get; set; }
    public Contract Contract { get; set; } = null!;
    public int VersionNumber { get; set; }
    public string Title { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public string? Description { get; set; }
    public string? ChangeSummary { get; set; }
    public int CreatedById { get; set; }
    public User CreatedBy { get; set; } = null!;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class ContractDocument
{
    public int Id { get; set; }
    public int ContractId { get; set; }
    public Contract Contract { get; set; } = null!;
    public string FileName { get; set; } = string.Empty;
    public string StoredFileName { get; set; } = string.Empty;
    public string MimeType { get; set; } = string.Empty;
    public long SizeBytes { get; set; }
    public DocumentType DocumentType { get; set; } = DocumentType.ContractPdf;
    public int VersionNumber { get; set; } = 1;
    public int UploadedById { get; set; }
    public User UploadedBy { get; set; } = null!;
    public DateTime UploadedAt { get; set; } = DateTime.UtcNow;
}

public class ApprovalHistory
{
    public int Id { get; set; }
    public int ContractId { get; set; }
    public Contract Contract { get; set; } = null!;
    public int UserId { get; set; }
    public User User { get; set; } = null!;
    public ApprovalDecision Decision { get; set; }
    public string? Comment { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class ContractComment
{
    public int Id { get; set; }
    public int ContractId { get; set; }
    public Contract Contract { get; set; } = null!;
    public int UserId { get; set; }
    public User User { get; set; } = null!;
    public string Content { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class ContractAmendment
{
    public int Id { get; set; }
    public int ContractId { get; set; }
    public Contract Contract { get; set; } = null!;
    public string Reference { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public decimal? NewAmount { get; set; }
    public DateOnly? NewEndDate { get; set; }
    public int CreatedById { get; set; }
    public User CreatedBy { get; set; } = null!;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
