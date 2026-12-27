namespace Hortiva.Application.Common;

/// <summary>Códigos de erro do contrato da API.</summary>
public static class CodigosDeErro
{
    public const string Validacao = "validacao";
    public const string NaoEncontrado = "nao-encontrado";
    public const string ConflitoDeVersao = "conflito-de-versao";
    public const string OperacaoRecusada = "operacao-recusada";
    public const string ContratoInvalido = "contrato-invalido";
}

public sealed record ErroDeAplicacao(string Codigo, string Mensagem, int? VersaoAtual = null);

/// <summary>Sucesso ou erro, sem a Application conhecer HTTP: a API mapeia o código para o status.</summary>
public sealed record Resultado<T>
{
    public T? Valor { get; }
    public ErroDeAplicacao? Erro { get; }
    public bool Sucesso => Erro is null;

    private Resultado(T? valor, ErroDeAplicacao? erro)
    {
        Valor = valor;
        Erro = erro;
    }

    public static Resultado<T> Ok(T valor) => new(valor, null);

    public static Resultado<T> Falha(string codigo, string mensagem, int? versaoAtual = null) =>
        new(default, new ErroDeAplicacao(codigo, mensagem, versaoAtual));

    // O ToString do record mostraria o valor num log, e ele pode ser um token recém-criado.
    public override string ToString() => Erro?.Codigo ?? "ok";
}
