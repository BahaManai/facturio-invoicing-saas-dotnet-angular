using Facturio.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Facturio.Infrastructure.Persistence.Configurations;

public sealed class QuoteConfiguration : IEntityTypeConfiguration<Quote>
{
    public void Configure(EntityTypeBuilder<Quote> builder)
    {
        builder.ToTable("quotes");

        builder.HasKey(q => q.Id);

        builder.Property(q => q.QuoteNumber).HasMaxLength(50).IsRequired();
        builder.Property(q => q.Status).HasConversion<string>().HasMaxLength(32).IsRequired();
        builder.Property(q => q.Currency).HasMaxLength(3).IsRequired();
        builder.Property(q => q.SubtotalAmount).HasPrecision(18, 3);
        builder.Property(q => q.DiscountAmount).HasPrecision(18, 3);
        builder.Property(q => q.VatAmount).HasPrecision(18, 3);
        builder.Property(q => q.TotalAmount).HasPrecision(18, 3);
        builder.Property(q => q.Notes).HasMaxLength(2000);
        builder.Property(q => q.TermsAndConditions).HasMaxLength(2000);
        builder.Property(q => q.PublicToken).HasMaxLength(128);
        builder.Property(q => q.AcceptedByName).HasMaxLength(150);

        builder.HasIndex(q => new { q.TenantId, q.QuoteNumber }).IsUnique();
        builder.HasIndex(q => new { q.TenantId, q.Status });
        builder.HasIndex(q => q.PublicToken).IsUnique().HasFilter("\"PublicToken\" IS NOT NULL");

        builder.HasOne(q => q.Tenant)
            .WithMany()
            .HasForeignKey(q => q.TenantId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(q => q.Client)
            .WithMany()
            .HasForeignKey(q => q.ClientId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasMany(q => q.Items)
            .WithOne(i => i.Quote)
            .HasForeignKey(i => i.QuoteId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Navigation(q => q.Items).UsePropertyAccessMode(PropertyAccessMode.Field);
    }
}
