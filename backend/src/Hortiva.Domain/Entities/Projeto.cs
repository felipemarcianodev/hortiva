using Hortiva.Domain.Exceptions;

namespace Hortiva.Domain.Entities;

/// <summary>
/// Projeto de espaço de cultivo. O documento do simulador (cfg, seq, objs, quotes) fica inteiro em
/// <see cref="Dados"/>, guardado como JSONB (ADR-005). O backend não recalcula as regras do simulador (ADR-003).
/// </summary>
public class Projeto
{
    public const int TamanhoMaximoDoNome = 200;

    /// <summary>Documento de um projeto que ainda não tem montagem: vazio e válido no contrato do simulador.</summary>
    public const string DadosSemMontagem = """{"cfg":{},"seq":1,"objs":[],"quotes":{}}""";

    public Guid Id { get; private set; }
    public string Nome { get; private set; } = string.Empty;
    public string Dados { get; private set; } = "{}";
    public int Versao { get; private set; }
    public Guid DonoId { get; private set; }
    public DateTime CriadoEm { get; private set; }
    public DateTime AtualizadoEm { get; private set; }

    private Projeto() { }

    public static Projeto Criar(string nome, string dados, DateTime agoraUtc, Guid donoId)
    {
        var nomeValido = ValidarNome(nome);
        ValidarDados(dados);
        if (donoId == Guid.Empty) throw new ArgumentException("O projeto precisa de um dono.", nameof(donoId));

        return new Projeto
        {
            Id = Guid.NewGuid(),
            Nome = nomeValido,
            Dados = dados,
            Versao = 1,
            DonoId = donoId,
            CriadoEm = agoraUtc,
            AtualizadoEm = agoraUtc,
        };
    }

    /// <summary>Renomeia sem gerar nova versão.</summary>
    public void Renomear(string nome, DateTime agoraUtc)
    {
        Nome = ValidarNome(nome);
        AtualizadoEm = agoraUtc;
    }

    /// <summary>Salva nome e dados e avança a versão. Falha se o cliente não tem a versão atual.</summary>
    public void Salvar(string nome, string dados, int versaoEsperada, DateTime agoraUtc)
    {
        var nomeValido = ValidarNome(nome);
        ValidarDados(dados);
        ExigirVersao(versaoEsperada);

        Nome = nomeValido;
        Dados = dados;
        Avancar(agoraUtc);
    }

    /// <summary>Restaura os dados de uma versão anterior como uma nova versão (o histórico não é reescrito).</summary>
    public void Restaurar(ProjetoVersao versao, int versaoEsperada, DateTime agoraUtc)
    {
        if (versao.ProjetoId != Id)
            throw new RecursoNaoEncontradoException("A versão informada não pertence a este projeto.");
        ExigirVersao(versaoEsperada);

        Dados = versao.Dados;
        Avancar(agoraUtc);
    }

    private void ExigirVersao(int versaoEsperada)
    {
        if (versaoEsperada != Versao) throw new ConflitoDeVersaoException(Versao);
    }

    private void Avancar(DateTime agoraUtc)
    {
        Versao++;
        AtualizadoEm = agoraUtc;
    }

    private static string ValidarNome(string nome)
    {
        if (string.IsNullOrWhiteSpace(nome)) throw new ArgumentException("O nome do projeto é obrigatório.", nameof(nome));
        var limpo = nome.Trim();
        if (limpo.Length > TamanhoMaximoDoNome)
            throw new ArgumentException($"O nome do projeto deve ter até {TamanhoMaximoDoNome} caracteres.", nameof(nome));
        return limpo;
    }

    private static void ValidarDados(string dados)
    {
        if (string.IsNullOrWhiteSpace(dados)) throw new ArgumentException("Os dados do projeto são obrigatórios.", nameof(dados));
    }
}
