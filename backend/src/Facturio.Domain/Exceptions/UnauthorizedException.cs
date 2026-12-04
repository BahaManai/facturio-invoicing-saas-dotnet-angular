namespace Facturio.Domain.Exceptions;

public class UnauthorizedException : DomainException
{
    public UnauthorizedException(string message = "Authentification requise ou identifiants invalides.") : base(message)
    {
    }
}
