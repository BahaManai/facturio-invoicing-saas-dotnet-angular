using Facturio.Application.Common.Interfaces;
using Facturio.Application.Features.Tenants.Dtos;
using Facturio.Domain.Entities;
using Facturio.Domain.Exceptions;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Tenants.Commands.UpdateCurrentTenant;

public sealed record UpdateCurrentTenantCommand(
    string Name,
    string? LegalName,
    string? TaxId,
    string Email,
    string? Phone,
    string? Address,
    string? City,
    string? Country,
    string DefaultCurrency,
    decimal DefaultVatRate,
    string QuotePrefix,
    string InvoicePrefix,
    int DefaultPaymentTermsDays,
    decimal StampDutyAmount,
    string? BankDetails,
    string? LegalFooterNote) : IRequest<TenantDto>;

public sealed class UpdateCurrentTenantCommandValidator : AbstractValidator<UpdateCurrentTenantCommand>
{
    public UpdateCurrentTenantCommandValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(150);
        RuleFor(x => x.LegalName).MaximumLength(200);
        RuleFor(x => x.TaxId).MaximumLength(50);
        RuleFor(x => x.Email).NotEmpty().EmailAddress().MaximumLength(256);
        RuleFor(x => x.Phone).MaximumLength(30);
        RuleFor(x => x.Address).MaximumLength(300);
        RuleFor(x => x.City).MaximumLength(100);
        RuleFor(x => x.Country).MaximumLength(100);
        RuleFor(x => x.DefaultCurrency).NotEmpty().Length(3);
        RuleFor(x => x.DefaultVatRate).InclusiveBetween(0m, 100m);
        RuleFor(x => x.QuotePrefix).NotEmpty().MaximumLength(10);
        RuleFor(x => x.InvoicePrefix).NotEmpty().MaximumLength(10);
        RuleFor(x => x.DefaultPaymentTermsDays).InclusiveBetween(0, 365);
        RuleFor(x => x.StampDutyAmount).GreaterThanOrEqualTo(0m);
        RuleFor(x => x.BankDetails).MaximumLength(500);
        RuleFor(x => x.LegalFooterNote).MaximumLength(500);
    }
}

public sealed class UpdateCurrentTenantCommandHandler(
    IApplicationDbContext dbContext,
    ITenantContext tenantContext,
    ICurrentUserService currentUserService,
    IAuditService auditService)
    : IRequestHandler<UpdateCurrentTenantCommand, TenantDto>
{
    public async Task<TenantDto> Handle(UpdateCurrentTenantCommand request, CancellationToken cancellationToken)
    {
        var tenantId = tenantContext.GetRequiredTenantId();

        var tenant = await dbContext.Tenants
            .FirstOrDefaultAsync(t => t.Id == tenantId, cancellationToken)
            ?? throw new NotFoundException(nameof(Tenant), tenantId);

        tenant.UpdateProfile(
            request.Name,
            request.LegalName,
            request.TaxId,
            request.Email,
            request.Phone,
            request.Address,
            request.City,
            request.Country,
            request.DefaultCurrency,
            request.DefaultVatRate,
            request.QuotePrefix,
            request.InvoicePrefix,
            request.DefaultPaymentTermsDays,
            request.StampDutyAmount,
            request.BankDetails,
            request.LegalFooterNote);

        await dbContext.SaveChangesAsync(cancellationToken);

        await auditService.LogAsync(
            tenantId,
            currentUserService.UserId,
            "TenantProfileUpdated",
            nameof(Tenant),
            tenant.Id,
            new { tenant.Name, tenant.DefaultCurrency, tenant.DefaultVatRate },
            cancellationToken);

        return tenant.ToDto();
    }
}
