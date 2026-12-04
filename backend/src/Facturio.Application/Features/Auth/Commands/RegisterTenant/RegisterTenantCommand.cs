using System.Text.Json;
using Facturio.Application.Common.Interfaces;
using Facturio.Application.Features.Auth.Dtos;
using Facturio.Domain.Entities;
using Facturio.Domain.Enums;
using Facturio.Domain.Exceptions;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Auth.Commands.RegisterTenant;

public sealed record RegisterTenantCommand(
    string CompanyName,
    string Email,
    string Password,
    string FirstName,
    string LastName,
    string DefaultCurrency = "TND",
    decimal DefaultVatRate = 19.00m,
    string? TaxId = null,
    string QuotePrefix = "DEV",
    string InvoicePrefix = "FAC",
    int DefaultPaymentTermsDays = 30,
    decimal StampDutyAmount = 0m) : IRequest<AuthResponse>;

public sealed class RegisterTenantCommandValidator : AbstractValidator<RegisterTenantCommand>
{
    public RegisterTenantCommandValidator()
    {
        RuleFor(x => x.CompanyName)
            .NotEmpty().WithMessage("Le nom de l'entreprise est requis.")
            .MaximumLength(150).WithMessage("Le nom de l'entreprise ne peut pas dépasser 150 caractères.");
        RuleFor(x => x.FirstName)
            .NotEmpty().WithMessage("Le prénom est requis.")
            .MaximumLength(100);
        RuleFor(x => x.LastName)
            .NotEmpty().WithMessage("Le nom est requis.")
            .MaximumLength(100);
        RuleFor(x => x.Email)
            .NotEmpty().WithMessage("L'adresse e-mail est requise.")
            .EmailAddress().WithMessage("L'adresse e-mail n'est pas valide.")
            .MaximumLength(256);
        RuleFor(x => x.Password)
            .NotEmpty().WithMessage("Le mot de passe est requis.")
            .MinimumLength(8).WithMessage("Le mot de passe doit contenir au moins 8 caractères.")
            .Matches("[A-Z]").WithMessage("Le mot de passe doit contenir au moins une lettre majuscule.")
            .Matches("[a-z]").WithMessage("Le mot de passe doit contenir au moins une lettre minuscule.")
            .Matches("[0-9]").WithMessage("Le mot de passe doit contenir au moins un chiffre.");
        RuleFor(x => x.DefaultCurrency)
            .NotEmpty().WithMessage("La devise est requise.")
            .Length(3).WithMessage("La devise doit contenir exactement 3 lettres (ex. TND, EUR, USD).");
        RuleFor(x => x.DefaultVatRate)
            .InclusiveBetween(0m, 100m).WithMessage("Le taux de TVA doit être compris entre 0 et 100.");
        RuleFor(x => x.QuotePrefix).NotEmpty().MaximumLength(10);
        RuleFor(x => x.InvoicePrefix).NotEmpty().MaximumLength(10);
        RuleFor(x => x.DefaultPaymentTermsDays).InclusiveBetween(0, 365);
        RuleFor(x => x.StampDutyAmount).GreaterThanOrEqualTo(0m);
        RuleFor(x => x.TaxId).MaximumLength(50);
    }
}

public sealed class RegisterTenantCommandHandler(
    IApplicationDbContext dbContext,
    IPasswordHasher passwordHasher,
    IJwtTokenGenerator jwtTokenGenerator,
    IDateTimeProvider dateTimeProvider)
    : IRequestHandler<RegisterTenantCommand, AuthResponse>
{
    public async Task<AuthResponse> Handle(RegisterTenantCommand request, CancellationToken cancellationToken)
    {
        var normalizedEmail = request.Email.Trim().ToLowerInvariant();

        var emailExists = await dbContext.Users
            .IgnoreQueryFilters()
            .AnyAsync(u => u.Email == normalizedEmail, cancellationToken);

        if (emailExists)
            throw new ConflictException("Un compte existe déjà avec cette adresse e-mail.");

        var now = dateTimeProvider.UtcNow;

        var tenant = Tenant.Create(
            name: request.CompanyName,
            email: normalizedEmail,
            defaultCurrency: request.DefaultCurrency,
            defaultVatRate: request.DefaultVatRate,
            quotePrefix: request.QuotePrefix,
            invoicePrefix: request.InvoicePrefix,
            defaultPaymentTermsDays: request.DefaultPaymentTermsDays,
            stampDutyAmount: request.StampDutyAmount,
            taxId: request.TaxId);

        var passwordHash = passwordHasher.Hash(request.Password);
        var adminUser = User.Create(
            tenantId: tenant.Id,
            firstName: request.FirstName,
            lastName: request.LastName,
            email: normalizedEmail,
            passwordHash: passwordHash,
            role: UserRole.TenantAdmin);

        adminUser.RecordLogin(now);

        var (accessToken, expiresAt) = jwtTokenGenerator.GenerateAccessToken(adminUser);
        var rawRefreshToken = jwtTokenGenerator.GenerateRefreshToken();
        var refreshTokenEntity = Domain.Entities.RefreshToken.Create(
            tenantId: tenant.Id,
            userId: adminUser.Id,
            tokenHash: jwtTokenGenerator.HashToken(rawRefreshToken),
            expiresAt: now.AddDays(jwtTokenGenerator.RefreshTokenDays),
            createdAt: now);

        var auditLog = AuditLog.Create(
            tenantId: tenant.Id,
            userId: adminUser.Id,
            action: "TenantRegistered",
            entityName: nameof(Tenant),
            entityId: tenant.Id,
            detailsJson: JsonSerializer.Serialize(new { companyName = tenant.Name, adminEmail = adminUser.Email }),
            occurredAt: now);

        dbContext.Tenants.Add(tenant);
        dbContext.Users.Add(adminUser);
        dbContext.RefreshTokens.Add(refreshTokenEntity);
        dbContext.AuditLogs.Add(auditLog);

        await dbContext.SaveChangesAsync(cancellationToken);

        return new AuthResponse(
            accessToken,
            expiresAt,
            rawRefreshToken,
            adminUser.ToAuthUserDto(),
            tenant.ToAuthTenantSummaryDto());
    }
}
