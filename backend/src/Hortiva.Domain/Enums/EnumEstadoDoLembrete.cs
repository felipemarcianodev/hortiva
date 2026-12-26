namespace Hortiva.Domain.Enums;

public enum EnumEstadoDoLembrete
{
    Agendado = 1,
    Enviado = 2,
    Falhou = 3,
    Cancelado = 4,

    /// <summary>Reservado pelo envio em andamento.</summary>
    Enviando = 5,
}
