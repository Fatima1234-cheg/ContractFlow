using ContractFlow.Application.Interfaces;
using ContractFlow.Application.Services;
using Microsoft.Extensions.DependencyInjection;

namespace ContractFlow.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<IUserService, UserService>();
        services.AddScoped<IThirdPartyService, ThirdPartyService>();
        services.AddScoped<IContractService, ContractService>();
        services.AddScoped<IDocumentService, DocumentService>();
        services.AddScoped<INotificationService, NotificationService>();
        services.AddScoped<IAuditService, AuditService>();
        services.AddScoped<IDashboardService, DashboardService>();
        services.AddScoped<IAdminSettingsService, AdminSettingsService>();
        return services;
    }
}
