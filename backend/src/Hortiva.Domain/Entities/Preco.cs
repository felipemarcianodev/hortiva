namespace Hortiva.Domain.Entities;

/// <summary>Preço de um item numa loja. Há no máximo um por par item e loja.</summary>
public class Preco
{
    public const decimal ValorMaximo = 9_999_999_999.99m;

    public Guid Id { get; private set; }
    public Guid ItemId { get; private set; }
    public Guid LojaId { get; private set; }
    public decimal Valor { get; private set; }
    public DateTime AtualizadoEm { get; private set; }

    private Preco() { }

    public static Preco Criar(Guid itemId, Guid lojaId, decimal valor, DateTime agoraUtc) => new()
    {
        Id = Guid.NewGuid(),
        ItemId = itemId,
        LojaId = lojaId,
        Valor = ValidarValor(valor),
        AtualizadoEm = agoraUtc,
    };

    public void Atualizar(decimal valor, DateTime agoraUtc)
    {
        Valor = ValidarValor(valor);
        AtualizadoEm = agoraUtc;
    }

    /// <summary>Arredonda para centavos. O valor precisa ser maior que zero.</summary>
    public static decimal ValidarValor(decimal valor)
    {
        var arredondado = Math.Round(valor, 2, MidpointRounding.AwayFromZero);
        if (arredondado <= 0 || arredondado > ValorMaximo)
            throw new ArgumentOutOfRangeException(nameof(valor), "O preço deve ser maior que zero.");
        return arredondado;
    }
}
