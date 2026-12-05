using System.Security.Cryptography;
using Facturio.Application.Common.Interfaces;

namespace Facturio.Infrastructure.Services;

public sealed class PublicTokenGenerator : IPublicTokenGenerator
{
    public string Generate()
    {
        var bytes = RandomNumberGenerator.GetBytes(32);
        return Convert.ToBase64String(bytes)
            .Replace("+", "-")
            .Replace("/", "_")
            .TrimEnd('=');
    }
}
