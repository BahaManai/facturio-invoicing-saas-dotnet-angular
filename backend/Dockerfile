# Stage 1: Build & Publish .NET 10 API
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY Facturio.sln ./
COPY src/Facturio.Domain/Facturio.Domain.csproj src/Facturio.Domain/
COPY src/Facturio.Application/Facturio.Application.csproj src/Facturio.Application/
COPY src/Facturio.Infrastructure/Facturio.Infrastructure.csproj src/Facturio.Infrastructure/
COPY src/Facturio.Api/Facturio.Api.csproj src/Facturio.Api/

RUN dotnet restore src/Facturio.Api/Facturio.Api.csproj

COPY src/ src/
RUN dotnet publish src/Facturio.Api/Facturio.Api.csproj -c Release -o /app/publish --no-restore

# Stage 2: Minimal ASP.NET Core 10 Runtime
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app

ENV ASPNETCORE_URLS=http://+:8080
ENV ASPNETCORE_ENVIRONMENT=Production

COPY --from=build /app/publish .
RUN mkdir -p /app/uploads && chown -R app:app /app/uploads

USER app
EXPOSE 8080

ENTRYPOINT ["dotnet", "Facturio.Api.dll"]
