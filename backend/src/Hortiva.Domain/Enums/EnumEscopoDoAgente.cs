namespace Hortiva.Domain.Enums;

/// <summary>O que o token do agente pode fazer. Cada valor inclui o anterior.</summary>
public enum EnumEscopoDoAgente
{
    Leitura = 1,

    /// <summary>Lê e registra no caderno.</summary>
    Caderno = 2,
}
