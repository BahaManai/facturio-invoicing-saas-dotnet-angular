using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Facturio.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class Sprint5TenantLogo : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "LogoStorageKey",
                table: "tenants",
                type: "character varying(260)",
                maxLength: 260,
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "LogoUpdatedAt",
                table: "tenants",
                type: "timestamp with time zone",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "LogoStorageKey",
                table: "tenants");

            migrationBuilder.DropColumn(
                name: "LogoUpdatedAt",
                table: "tenants");
        }
    }
}
