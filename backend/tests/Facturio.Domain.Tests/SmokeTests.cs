using Xunit;

namespace Facturio.Domain.Tests;

public class SmokeTests
{
    [Fact]
    public void DomainAssembly_ShouldBeLoaded()
    {
        var assemblyName = typeof(Facturio.Domain.AssemblyReference).Assembly.GetName().Name;
        Assert.Equal("Facturio.Domain", assemblyName);
    }
}
