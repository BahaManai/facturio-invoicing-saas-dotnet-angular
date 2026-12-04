using Facturio.Domain.Entities;
using Facturio.Domain.Enums;

namespace Facturio.Application.Features.Users.Dtos;

public sealed record UserDto(
    Guid Id,
    string FirstName,
    string LastName,
    string FullName,
    string Email,
    UserRole Role,
    bool IsActive,
    DateTimeOffset? LastLoginAt,
    DateTimeOffset CreatedAt);

public static class UserMappings
{
    public static UserDto ToDto(this User user) => new(
        user.Id,
        user.FirstName,
        user.LastName,
        user.FullName,
        user.Email,
        user.Role,
        user.IsActive,
        user.LastLoginAt,
        user.CreatedAt);
}
