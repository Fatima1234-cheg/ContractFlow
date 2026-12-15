using ContractFlow.Domain.Entities;
using ContractFlow.Domain.Enums;
using ContractFlow.Domain.Interfaces;
using ContractFlow.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace ContractFlow.Infrastructure.Services;

public sealed class LoggingEmailService : IEmailService
{
    private readonly ILogger<LoggingEmailService> _logger;

    public LoggingEmailService(ILogger<LoggingEmailService> logger) => _logger = logger;

    public Task SendAsync(string toEmail, string subject, string body, CancellationToken ct = default)
    {
        _logger.LogInformation("[ContractFlow Email] To={To} | Subject={Subject} | Body={Body}", toEmail, subject, body);
        return Task.CompletedTask;
    }
}

public sealed class ContractExpirationMonitorService : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<ContractExpirationMonitorService> _logger;

    public ContractExpirationMonitorService(IServiceScopeFactory scopeFactory, ILogger<ContractExpirationMonitorService> logger)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        // Initial delay so DB seeding finishes cleanly at startup
        await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken);

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await CheckExpirationsAsync(stoppingToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                _logger.LogError(ex, "Erreur lors de la vérification automatique des échéances contractuelles.");
            }

            await Task.Delay(TimeSpan.FromHours(1), stoppingToken);
        }
    }

    public async Task CheckExpirationsAsync(CancellationToken ct = default)
    {
        using var scope = _scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        var emailService = scope.ServiceProvider.GetRequiredService<IEmailService>();

        var settings = await db.AlertSettings
            .Where(s => s.IsEnabled)
            .OrderBy(s => s.DaysBeforeExpiration)
            .ToListAsync(ct);

        if (settings.Count == 0) return;

        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var maxThreshold = settings.Max(s => s.DaysBeforeExpiration);
        var upperBound = today.AddDays(maxThreshold);

        var contracts = await db.Contracts
            .Include(c => c.Owner)
            .Include(c => c.ThirdParty)
            .Where(c => c.Status != ContractStatus.Archived &&
                        c.Status != ContractStatus.Rejected &&
                        c.EndDate >= today &&
                        c.EndDate <= upperBound)
            .ToListAsync(ct);

        if (contracts.Count == 0) return;

        var managers = await db.Users
            .Include(u => u.Role)
            .Where(u => u.IsActive && (u.Role.Name == RoleNames.Manager || u.Role.Name == RoleNames.Admin))
            .ToListAsync(ct);

        var createdNotifications = 0;

        foreach (var contract in contracts)
        {
            var daysLeft = contract.DaysUntilExpiration(today);
            var matchedThreshold = settings
                .Where(s => daysLeft <= s.DaysBeforeExpiration)
                .OrderBy(s => s.DaysBeforeExpiration)
                .FirstOrDefault();

            if (matchedThreshold is null) continue;

            var recipients = new Dictionary<int, User>();
            if (matchedThreshold.NotifyOwner && contract.Owner.IsActive)
                recipients[contract.OwnerId] = contract.Owner;

            if (matchedThreshold.NotifyManagers)
            {
                foreach (var m in managers)
                    recipients[m.Id] = m;
            }

            foreach (var recipient in recipients.Values)
            {
                var alreadyExists = await db.Notifications.AnyAsync(n =>
                    n.ContractId == contract.Id &&
                    n.UserId == recipient.Id &&
                    n.AlertType == "ExpirationAlert" &&
                    n.ThresholdDays == matchedThreshold.DaysBeforeExpiration, ct);

                if (alreadyExists) continue;

                var title = daysLeft == 0
                    ? $"Expiration aujourd'hui : {contract.Reference}"
                    : $"Échéance dans {daysLeft} jour(s) : {contract.Reference}";

                var message = $"Le contrat « {contract.Title} » ({contract.ThirdParty.Name}) arrive à expiration le {contract.EndDate:dd/MM/yyyy}.";

                db.Notifications.Add(new Notification
                {
                    UserId = recipient.Id,
                    ContractId = contract.Id,
                    Title = title,
                    Message = message,
                    AlertType = "ExpirationAlert",
                    ThresholdDays = matchedThreshold.DaysBeforeExpiration
                });

                createdNotifications++;
                await emailService.SendAsync(recipient.Email, title, message, ct);
            }
        }

        if (createdNotifications > 0)
        {
            await db.SaveChangesAsync(ct);
            _logger.LogInformation("{Count} notification(s) d'échéance générée(s).", createdNotifications);
        }
    }
}
