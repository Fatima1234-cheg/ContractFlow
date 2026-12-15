FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src

COPY ContractFlow.sln .
COPY src/ContractFlow.Domain/ContractFlow.Domain.csproj src/ContractFlow.Domain/
COPY src/ContractFlow.Application/ContractFlow.Application.csproj src/ContractFlow.Application/
COPY src/ContractFlow.Infrastructure/ContractFlow.Infrastructure.csproj src/ContractFlow.Infrastructure/
COPY src/ContractFlow.API/ContractFlow.API.csproj src/ContractFlow.API/
RUN dotnet restore src/ContractFlow.API/ContractFlow.API.csproj

COPY src/ src/
RUN dotnet publish src/ContractFlow.API/ContractFlow.API.csproj -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS runtime
WORKDIR /app
EXPOSE 8080
ENV ASPNETCORE_URLS=http://+:8080

COPY --from=build /app/publish .
RUN mkdir -p /app/uploads

ENTRYPOINT ["dotnet", "ContractFlow.API.dll"]
