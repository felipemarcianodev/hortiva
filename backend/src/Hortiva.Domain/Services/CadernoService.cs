using Hortiva.Domain.Entities;
using Hortiva.Domain.Enums;
using Hortiva.Domain.Exceptions;
using Hortiva.Domain.Interfaces;

namespace Hortiva.Domain.Services;

/// <summary>Ações sobre o caderno do projeto. As mudanças ficam pendentes: quem chama grava.</summary>
public class CadernoService(ICadernoRepositorio cadernos, LembreteService servicoLembretes, IEnumerable<ICriadorRegistro> criadores, TimeProvider relogio)
{
    public async Task<Caderno> ObterCadernoAsync(Guid projetoId, CancellationToken cancellationToken = default) =>
        await cadernos.ObterAsync(projetoId, cancellationToken) ?? throw new RecursoNaoEncontradoException("Projeto não encontrado.");

    public async Task MudarSituacaoAsync(Caderno caderno, EnumSituacaoProjeto situacao, OrigemDoRegistro origem, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(caderno);
        ArgumentNullException.ThrowIfNull(origem);
        if (caderno.MudarSituacao(situacao, origem, relogio.ObterAgora()) is not { } registro) return;

        cadernos.AdicionarRegistro(registro);
        if (situacao == EnumSituacaoProjeto.Concluido) await servicoLembretes.CancelarLembretesPassoAsync(caderno.ProjetoId, cancellationToken);
    }

    public async Task DefinirProximoPassoAsync(Caderno caderno, string? texto, DateOnly? data, OrigemDoRegistro origem, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(caderno);
        ArgumentNullException.ThrowIfNull(origem);
        if (caderno.DefinirProximoPasso(texto, data, origem, relogio.ObterAgora()) is not { } registro) return;

        cadernos.AdicionarRegistro(registro);
        await servicoLembretes.CancelarLembretesPassoAsync(caderno.ProjetoId, cancellationToken);
    }

    public void AcrescentarRegistro(Guid projetoId, RegistroInformado informado, OrigemDoRegistro origem)
    {
        ArgumentNullException.ThrowIfNull(informado);
        ArgumentNullException.ThrowIfNull(origem);
        var criador = criadores.FirstOrDefault(c => c.Tipo == informado.Tipo)
            ?? throw new EntradaInvalidaException("O tipo do registro deve ser anotação, decisão ou link.");
        cadernos.AdicionarRegistro(criador.CriarRegistro(projetoId, informado, origem, relogio.ObterAgora()));
    }

    public async Task DesfazerRegistroAsync(Caderno caderno, Guid registroId, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(caderno);
        var registro = await cadernos.ObterRegistroAsync(caderno.ProjetoId, registroId, cancellationToken)
            ?? throw new RecursoNaoEncontradoException("Registro não encontrado.");
        caderno.Desfazer(registro, await cadernos.VerificarMudancaPosteriorAsync(registro, cancellationToken), relogio.ObterAgora());
        if (registro.Tipo == EnumTipoRegistro.MudancaDeProximoPasso) await servicoLembretes.CancelarLembretesPassoAsync(caderno.ProjetoId, cancellationToken);
    }
}
