namespace Facturio.Domain.Exceptions;

public class ForbiddenException : DomainException
{
    public ForbiddenException(string message = "Accès refusé.") : base(message)
    {
    }
}
