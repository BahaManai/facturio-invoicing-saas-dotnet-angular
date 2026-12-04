using Facturio.Domain.Entities;

namespace Facturio.Application.Common.Interfaces;

public interface IJwtTokenGenerator
{
    (string AccessToken, DateTimeOffset ExpiresAt) GenerateAccessToken(User user);
    string GenerateRefreshToken();
    string HashToken(string rawToken);
    int RefreshTokenDays { get; }
}
