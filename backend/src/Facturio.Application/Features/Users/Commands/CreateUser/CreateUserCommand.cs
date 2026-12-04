using Facturio.Application.Common.Interfaces;
using Facturio.Application.Features.Users.Dtos;
using Facturio.Domain.Entities;
using Facturio.Domain.Enums;
using Facturio.Domain.Exceptions;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Users.Commands.CreateUser;

public sealed record CreateUserCommand(
    string FirstName,
    string LastName,
    string Email,
    string Password,
    UserRole Role = UserRole.Staff) : IRequest<UserDto>;

public sealed class CreateUserCommandValidator : AbstractValidator<CreateUserCommand>
{
    public CreateUserCommandValidator()
    {
        RuleFor(x => x.FirstName).NotEmpty().MaximumLength(100);
        RuleFor(x => x.LastName).NotEmpty().MaximumLength(100);
        RuleFor(x => x.Email).NotEmpty().EmailAddress().MaximumLength(256);
        RuleFor(x => x.Password)
            .NotEmpty()
            .MinimumLength(8).WithMessage("Le mot de passe doit contenir au moins 8 caractères.")
            .Matches("[A-Z]").WithMessage("Le mot de passe doit contenir au moins une lettre majuscule.")
            .Matches("[a-z]").WithMessage("Le mot de passe doit contenir au moins une lettre minuscule.")
            .Matches("[0-9]").WithMessage("Le mot de passe doit contenir au moins un chiffre.");
        RuleFor(x => x.Role).IsInEnum();
    }
}

public sealed class CreateUserCommandHandler(
    IApplicationDbContext dbContext,
    ITenantContext tenantContext,
    ICurrentUserService currentUserService,
    IPasswordHasher passwordHasher,
    IAuditService auditService)
    : IRequestHandler<CreateUserCommand, UserDto>
{
    public async Task<UserDto> Handle(CreateUserCommand request, CancellationToken cancellationToken)
    {
        var tenantId = tenantContext.GetRequiredTenantId();
        var normalizedEmail = request.Email.Trim().ToLowerInvariant();

        var emailExists = await dbContext.Users
            .IgnoreQueryFilters()
            .AnyAsync(u => u.Email == normalizedEmail, cancellationToken);

        if (emailExists)
            throw new ConflictException("Un utilisateur existe déjà avec cette adresse e-mail.");

        var passwordHash = passwordHasher.Hash(request.Password);
        var user = User.Create(
            tenantId,
            request.FirstName,
            request.LastName,
            normalizedEmail,
            passwordHash,
            request.Role);

        dbContext.Users.Add(user);
        await dbContext.SaveChangesAsync(cancellationToken);

        await auditService.LogAsync(
            tenantId,
            currentUserService.UserId,
            "UserCreated",
            nameof(User),
            user.Id,
            new { user.Email, Role = user.Role.ToString() },
            cancellationToken);

        return user.ToDto();
    }
}
