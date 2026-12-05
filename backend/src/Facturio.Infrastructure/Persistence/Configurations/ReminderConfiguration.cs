using Facturio.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Facturio.Infrastructure.Persistence.Configurations;

public sealed class ReminderConfiguration : IEntityTypeConfiguration<Reminder>
{
    public void Configure(EntityTypeBuilder<Reminder> builder)
    {
        builder.ToTable("reminders");

        builder.HasKey(r => r.Id);

        builder.Property(r => r.Level).HasConversion<string>().HasMaxLength(32).IsRequired();
        builder.Property(r => r.Status).HasConversion<string>().HasMaxLength(32).IsRequired();
        builder.Property(r => r.Channel).HasMaxLength(32).IsRequired();
        builder.Property(r => r.RecipientEmail).HasMaxLength(256).IsRequired();
        builder.Property(r => r.Subject).HasMaxLength(300).IsRequired();
        builder.Property(r => r.GeneratedContent).HasMaxLength(8000).IsRequired();
        builder.Property(r => r.ErrorMessage).HasMaxLength(1000);

        builder.HasIndex(r => new { r.TenantId, r.Status });
        builder.HasIndex(r => new { r.TenantId, r.InvoiceId, r.Level }).IsUnique();

        builder.HasOne(r => r.Invoice)
            .WithMany()
            .HasForeignKey(r => r.InvoiceId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
