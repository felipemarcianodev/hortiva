using Hortiva.Domain.Enums;
using Hortiva.Domain.Exceptions;

namespace Hortiva.Domain.Entities;

/// <summary>Preferências de quem entrou, uma linha por usuário. Quem nunca escolheu nada fica com os padrões, sem linha no banco.</summary>
public class PreferenciasDoUsuario
{
    public const EnumPaleta PaletaPadrao = EnumPaleta.Salvia;
    public const string MensagemPaletaInvalida = "Paleta inválida: use Sálvia ou Brisa.";

    public Guid UsuarioId { get; private set; }
    public EnumPaleta Paleta { get; private set; } = PaletaPadrao;
    public DateTime AtualizadoEm { get; private set; }

    private PreferenciasDoUsuario() { }

    public PreferenciasDoUsuario(Guid usuarioId) => UsuarioId = usuarioId;

    public void EscolherPaleta(EnumPaleta paleta, DateTime agoraUtc)
    {
        if (!Enum.IsDefined(paleta)) throw new EntradaInvalidaException(MensagemPaletaInvalida);
        Paleta = paleta;
        AtualizadoEm = agoraUtc;
    }
}
