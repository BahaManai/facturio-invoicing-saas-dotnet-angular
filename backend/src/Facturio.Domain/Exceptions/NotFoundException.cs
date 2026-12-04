namespace Facturio.Domain.Exceptions;

public class NotFoundException : DomainException
{
    public NotFoundException(string entityName, object key)
        : base($"{entityName} ({key}) est introuvable.")
    {
    }

    public NotFoundException(string message) : base(message)
    {
    }
}
