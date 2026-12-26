namespace Hortiva.Domain.Enums;

public enum EnumTipoRegistro
{
    Anotacao = 1,
    Decisao = 2,
    Link = 3,

    /// <summary>Gerado pelo próprio caderno quando a situação muda.</summary>
    MudancaDeSituacao = 4,

    /// <summary>Gerado pelo próprio caderno quando o próximo passo muda.</summary>
    MudancaDeProximoPasso = 5,
}
