namespace ContractFlow.Domain.Enums;

public enum ContractStatus
{
    Draft = 0,
    PendingApproval = 1,
    Approved = 2,
    Rejected = 3,
    Signed = 4,
    Archived = 5
}

public enum ThirdPartyType
{
    Client = 0,
    Supplier = 1,
    Partner = 2
}

public enum ApprovalDecision
{
    Submitted = 0,
    Approved = 1,
    Rejected = 2,
    Signed = 3,
    Archived = 4
}

public enum DocumentType
{
    ContractPdf = 0,
    SignedContract = 1,
    Annex = 2,
    Specification = 3,
    Amendment = 4,
    Supporting = 5
}

public static class RoleNames
{
    public const string Admin = "Admin";
    public const string Manager = "Manager";
    public const string Gestionnaire = "Gestionnaire";
    public const string Lecteur = "Lecteur";
}
