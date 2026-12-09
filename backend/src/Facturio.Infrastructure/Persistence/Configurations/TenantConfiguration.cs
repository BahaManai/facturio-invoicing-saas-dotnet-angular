using Facturio.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Facturio.Infrastructure.Persistence.Configurations;

public sealed class TenantConfiguration : IEntityTypeConfiguration<Tenant>
{
    public void Configure(EntityTypeBuilder<Tenant> builder)
    {
        builder.ToTable("tenants");

        builder.HasKey(t => t.Id);

        builder.Property(t => t.Name).HasMaxLength(150).IsRequired();
        builder.Property(t => t.LegalName).HasMaxLength(200);
        builder.Property(t => t.TaxId).HasMaxLength(50);
        builder.Property(t => t.Email).HasMaxLength(256).IsRequired();
        builder.Property(t => t.Phone).HasMaxLength(30);
        builder.Property(t => t.Address).HasMaxLength(300);
        builder.Property(t => t.City).HasMaxLength(100);
        builder.Property(t => t.Country).HasMaxLength(100);
        builder.Property(t => t.DefaultCurrency).HasMaxLength(3).IsRequired();
        builder.Property(t => t.DefaultVatRate).HasPrecision(5, 2);
        builder.Property(t => t.QuotePrefix).HasMaxLength(10).IsRequired();
        builder.Property(t => t.InvoicePrefix).HasMaxLength(10).IsRequired();
        builder.Property(t => t.StampDutyAmount).HasPrecision(18, 3);
        builder.Property(t => t.BankDetails).HasMaxLength(500);
        builder.Property(t => t.LegalFooterNote).HasMaxLength(500);
        builder.Property(t => t.LogoStorageKey).HasMaxLength(260);

        builder.HasIndex(t => t.Email);
    }
}
