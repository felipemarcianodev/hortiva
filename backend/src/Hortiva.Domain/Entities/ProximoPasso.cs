namespace Hortiva.Domain.Entities;

/// <summary>O próximo passo do projeto, com data opcional.</summary>
public sealed record ProximoPasso(string Texto, DateOnly? Data);
