using Xunit;

namespace Facturio.Application.Tests;

public class SmokeTests
{
    [Fact]
    public void ApplicationAssembly_ShouldBeLoaded()
    {
        var assemblyName = typeof(Facturio.Application.AssemblyReference).Assembly.GetName().Name;
        Assert.Equal("Facturio.Application", assemblyName);
    }
}
