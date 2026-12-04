using Facturio.Application.Features.Auth.Commands.RegisterTenant;
using Facturio.Application.Features.Clients.Commands.CreateClient;
using Xunit;

namespace Facturio.Application.Tests.Validation;

public sealed class ValidatorTests
{
    [Fact]
    public void RegisterTenantValidator_ShouldFail_WhenPasswordIsWeakOrEmailInvalid()
    {
        var validator = new RegisterTenantCommandValidator();

        var result = validator.Validate(new RegisterTenantCommand(
            CompanyName: "",
            Email: "not-an-email",
            Password: "weak",
            FirstName: "A",
            LastName: "B",
            DefaultCurrency: "TN",
            DefaultVatRate: 150m));

        Assert.False(result.IsValid);
        Assert.Contains(result.Errors, e => e.PropertyName == nameof(RegisterTenantCommand.CompanyName));
        Assert.Contains(result.Errors, e => e.PropertyName == nameof(RegisterTenantCommand.Email));
        Assert.Contains(result.Errors, e => e.PropertyName == nameof(RegisterTenantCommand.Password));
        Assert.Contains(result.Errors, e => e.PropertyName == nameof(RegisterTenantCommand.DefaultCurrency));
        Assert.Contains(result.Errors, e => e.PropertyName == nameof(RegisterTenantCommand.DefaultVatRate));
    }

    [Fact]
    public void CreateClientValidator_ShouldPass_WhenInputIsValid()
    {
        var validator = new CreateClientCommandValidator();

        var result = validator.Validate(new CreateClientCommand(
            CompanyName: "Client Pro SARL",
            Email: "facturation@clientpro.tn",
            DefaultPaymentTermsDays: 30));

        Assert.True(result.IsValid);
    }
}
