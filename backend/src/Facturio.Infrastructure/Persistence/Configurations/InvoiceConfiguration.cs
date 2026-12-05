using Facturio.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Facturio.Infrastructure.Persistence.Configurations;

public sealed class InvoiceConfiguration : IEntityTypeConfiguration<Invoice>
{
    public void Configure(EntityTypeBuilder<Invoice> builder)
    {
        builder.ToTable("invoices");

        builder.HasKey(i => i.Id);

        builder.Property(i => i.InvoiceNumber).HasMaxLength(50).IsRequired();
        builder.Property(i => i.Status).HasConversion<string>().HasMaxLength(32).IsRequired();
        builder.Property(i => i.Currency).HasMaxLength(3).IsRequired();
        builder.Property(i => i.SubtotalAmount).HasPrecision(18, 3);
        builder.Property(i => i.DiscountAmount).HasPrecision(18, 3);
        builder.Property(i => i.VatAmount).HasPrecision(18, 3);
        builder.Property(i => i.StampDutyAmount).HasPrecision(18, 3);
        builder.Property(i => i.TotalAmount).HasPrecision(18, 3);
        builder.Property(i => i.AmountPaid).HasPrecision(18, 3);
        builder.Property(i => i.Notes).HasMaxLength(2000);
        builder.Property(i => i.PublicToken).HasMaxLength(128);

        builder.Ignore(i => i.RemainingAmount);
        builder.Ignore(i => i.IsLocked);

        builder.HasIndex(i => new { i.TenantId, i.InvoiceNumber }).IsUnique();
        builder.HasIndex(i => new { i.TenantId, i.Status, i.DueDate });
        builder.HasIndex(i => i.PublicToken).IsUnique().HasFilter("\"PublicToken\" IS NOT NULL");
        builder.HasIndex(i => i.SourceQuoteId).IsUnique().HasFilter("\"SourceQuoteId\" IS NOT NULL");

        builder.HasOne(i => i.Tenant)
            .WithMany()
            .HasForeignKey(i => i.TenantId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(i => i.Client)
            .WithMany()
            .HasForeignKey(i => i.ClientId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(i => i.SourceQuote)
            .WithOne()
            .HasForeignKey<Invoice>(i => i.SourceQuoteId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasMany(i => i.Items)
            .WithOne(item => item.Invoice)
            .HasForeignKey(item => item.InvoiceId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(i => i.Payments)
            .WithOne(p => p.Invoice)
            .HasForeignKey(p => p.InvoiceId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Navigation(i => i.Items).UsePropertyAccessMode(PropertyAccessMode.Field);
        builder.Navigation(i => i.Payments).UsePropertyAccessMode(PropertyAccessMode.Field);
    }
}
