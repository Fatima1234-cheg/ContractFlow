namespace ContractFlow.Domain.Entities;

public class Notification
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public User User { get; set; } = null!;
    public int? ContractId { get; set; }
    public Contract? Contract { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public string AlertType { get; set; } = "System"; // ExpirationAlert | WorkflowAlert | System
    public int? ThresholdDays { get; set; }
    public bool IsRead { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class AuditLog
{
    public int Id { get; set; }
    public int? UserId { get; set; }
    public User? User { get; set; }
    public string Action { get; set; } = string.Empty;
    public string EntityName { get; set; } = string.Empty;
    public int EntityId { get; set; }
    public string? OldValue { get; set; }
    public string? NewValue { get; set; }
    public string? Comment { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class AlertSetting
{
    public int Id { get; set; }
    public int DaysBeforeExpiration { get; set; }
    public string Label { get; set; } = string.Empty;
    public bool IsEnabled { get; set; } = true;
    public bool NotifyOwner { get; set; } = true;
    public bool NotifyManagers { get; set; } = true;
}
