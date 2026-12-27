using Hortiva.Domain.Enums;
using Hortiva.Domain.Exceptions;

namespace Hortiva.Domain.Entities;

/// <summary>
/// Situação e próximo passo de um projeto. Fica fora do <see cref="Projeto"/> para gravar no caderno não disputar a
/// versão da montagem (ADR-007). Toda mudança devolve o registro que entra no histórico.
/// </summary>
public class Caderno
{
    public const int TamanhoMaximoDoPasso = 300;

    public Guid ProjetoId { get; private set; }
    public EnumSituacaoProjeto Situacao { get; private set; }
    public string? PassoTexto { get; private set; }
    public DateOnly? PassoData { get; private set; }

    /// <summary>Controle de concorrência: avança a cada mudança.</summary>
    public int Revisao { get; private set; }

    public ProximoPasso? ProximoPasso => PassoTexto is null ? null : new ProximoPasso(PassoTexto, PassoData);

    private Caderno() { }

    public static Caderno Criar(Guid projetoId, EnumSituacaoProjeto situacao) => new()
    {
        ProjetoId = projetoId,
        Situacao = Validar(situacao),
        Revisao = 1,
    };

    /// <summary>Nulo quando a situação já era essa.</summary>
    public RegistroDoCaderno? MudarSituacao(EnumSituacaoProjeto nova, OrigemDoRegistro origem, DateTime agoraUtc)
    {
        Validar(nova);
        if (nova == Situacao) return null;
        var registro = RegistroDoCaderno.CriarMudancaSituacao(ProjetoId, Situacao, nova, origem, agoraUtc);
        Situacao = nova;
        Revisao++;
        return registro;
    }

    /// <summary>Texto vazio tira o próximo passo. Nulo quando nada muda.</summary>
    public RegistroDoCaderno? DefinirProximoPasso(string? texto, DateOnly? data, OrigemDoRegistro origem, DateTime agoraUtc)
    {
        var limpo = TextoDoCaderno.LimparOpcional(texto, TamanhoMaximoDoPasso, "Próximo passo");
        if (limpo is null && data is not null) throw new EntradaInvalidaException("Próximo passo: a data precisa de um texto.");
        var novo = limpo is null ? null : new ProximoPasso(limpo, data);
        if (novo == ProximoPasso) return null;

        var registro = RegistroDoCaderno.CriarMudancaPasso(ProjetoId, ProximoPasso, novo, origem, agoraUtc);
        Aplicar(novo);
        return registro;
    }

    /// <summary>
    /// Marca o registro como desfeito. Nas mudanças de situação e de próximo passo, volta o valor anterior, desde que
    /// nenhuma mudança mais nova do mesmo tipo esteja valendo.
    /// </summary>
    public void Desfazer(RegistroDoCaderno registro, bool haMudancaMaisNova, DateTime agoraUtc)
    {
        if (registro.ProjetoId != ProjetoId) throw new RecursoNaoEncontradoException("O registro não pertence a este projeto.");
        var mudanca = registro.Tipo is EnumTipoRegistro.MudancaDeSituacao or EnumTipoRegistro.MudancaDeProximoPasso;
        if (mudanca && registro.DesfeitoEm is null && haMudancaMaisNova)
            throw new OperacaoRecusadaException("Já houve uma mudança mais nova. Desfaça primeiro a mais recente.");

        registro.MarcarDesfeito(agoraUtc);
        if (registro.Tipo == EnumTipoRegistro.MudancaDeSituacao)
        {
            Situacao = registro.SituacaoAnterior!.Value;
            Revisao++;
        }
        else if (registro.Tipo == EnumTipoRegistro.MudancaDeProximoPasso)
        {
            Aplicar(registro.PassoAnterior is null ? null : new ProximoPasso(registro.PassoAnterior, registro.DataAnterior));
        }
    }

    private void Aplicar(ProximoPasso? passo)
    {
        PassoTexto = passo?.Texto;
        PassoData = passo?.Data;
        Revisao++;
    }

    private static EnumSituacaoProjeto Validar(EnumSituacaoProjeto situacao) =>
        Enum.IsDefined(situacao) ? situacao : throw new EntradaInvalidaException("Situação inválida: use ideia, ativo, parado ou concluído.");
}
