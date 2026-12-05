using Facturio.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Facturio.Infrastructure.Persistence.Configurations;

public sealed class InvoiceItemConfiguration : IEntityTypeConfiguration<InvoiceItem>
{
    public void Configure(EntityTypeBuilder<InvoiceItem> builder)
    {
        builder.ToTable("invoice_items");

        builder.HasKey(i => i.Id);

        builder.Property(i => i.Description).HasMaxLength(500).IsRequired();
        builder.Property(i => i.Unit).HasMaxLength(30).IsRequired();
        builder.Property(i => i.Quantity).HasPrecision(18, 3);
        builder.Property(i => i.UnitPrice).HasPrecision(18, 3);
        builder.Property(i => i.DiscountRate).HasPrecision(5, 2);
        builder.Property(i => i.VatRate).HasPrecision(5, 2);
        builder.Property(i => i.LineDiscountAmount).HasPrecision(18, 3);
        builder.Property(i => i.LineSubtotal).HasPrecision(18, 3);
        builder.Property(i => i.LineVatAmount).HasPrecision(18, 3);
        builder.Property(i => i.LineTotal).HasPrecision(18, 3);

        builder.HasIndex(i => new { i.TenantId, i.InvoiceId });

        builder.HasOne(i => i.CatalogItem)
            .WithMany()
            .HasForeignKey(i => i.CatalogItemId)
            .OnDelete(DeleteBehavior.SetNull);
    }
}
