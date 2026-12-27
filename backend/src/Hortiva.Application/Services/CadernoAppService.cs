using Hortiva.Application.Adapters;
using Hortiva.Application.Common;
using Hortiva.Application.Dtos;
using Hortiva.Domain.Entities;
using Hortiva.Domain.Enums;
using Hortiva.Domain.Exceptions;
using Hortiva.Domain.Interfaces;

namespace Hortiva.Application.Services;

public class CadernoAppService(
    IProjetoRepositorio projetos,
    ICadernoRepositorio cadernos,
    ILembreteRepositorio lembretes,
    IUnidadeDeTrabalho unidadeDeTrabalho,
    TimeProvider relogio) : ICadernoAppService
{
    public Task<Resultado<CadernoDto>> AbrirAsync(Guid projetoId, CancellationToken cancellationToken = default) =>
        ExecutarAsync(projetoId, null, cancellationToken);

    public Task<Resultado<CadernoDto>> MudarSituacaoAsync(Guid projetoId, MudarSituacaoRequest? requisicao, AutorDaGravacao autor, CancellationToken cancellationToken = default) =>
        ExecutarAsync(projetoId, async (caderno, agora) =>
        {
            if (requisicao?.Situacao is not { } situacao) throw new EntradaInvalidaException("A situação é obrigatória.");
            var registro = caderno.MudarSituacao(situacao, autor.Origem, agora);
            Guardar(registro);
            if (registro is not null && situacao == EnumSituacaoProjeto.Concluido) await CancelarLembretesDoPassoAsync(projetoId, cancellationToken);
        }, cancellationToken);

    public Task<Resultado<CadernoDto>> DefinirProximoPassoAsync(Guid projetoId, DefinirProximoPassoRequest? requisicao, AutorDaGravacao autor, CancellationToken cancellationToken = default) =>
        ExecutarAsync(projetoId, async (caderno, agora) =>
        {
            if (requisicao is null) throw new EntradaInvalidaException("Informe o próximo passo.");
            var registro = caderno.DefinirProximoPasso(requisicao.Texto, requisicao.Data, autor.Origem, agora);
            Guardar(registro);
            if (registro is not null) await CancelarLembretesDoPassoAsync(projetoId, cancellationToken);
        }, cancellationToken);

    public Task<Resultado<CadernoDto>> AcrescentarAsync(Guid projetoId, AcrescentarRegistroRequest? requisicao, AutorDaGravacao autor, CancellationToken cancellationToken = default) =>
        ExecutarAsync(projetoId, (_, agora) =>
        {
            Guardar(requisicao?.Tipo switch
            {
                EnumTipoRegistro.Anotacao => RegistroDoCaderno.Anotacao(projetoId, requisicao.Texto, autor.Origem, agora),
                EnumTipoRegistro.Decisao => RegistroDoCaderno.Decisao(projetoId, requisicao.Texto, requisicao.Motivo, autor.Origem, agora),
                EnumTipoRegistro.Link => RegistroDoCaderno.Link(projetoId, requisicao.Url, requisicao.Texto, autor.Origem, agora),
                _ => throw new EntradaInvalidaException("O tipo do registro deve ser anotação, decisão ou link."),
            });
            return Task.CompletedTask;
        }, cancellationToken);

    public Task<Resultado<CadernoDto>> DesfazerAsync(Guid projetoId, Guid registroId, CancellationToken cancellationToken = default) =>
        ExecutarAsync(projetoId, async (caderno, agora) =>
        {
            var registro = await cadernos.ObterRegistroAsync(projetoId, registroId, cancellationToken)
                ?? throw new RecursoNaoEncontradoException("Registro não encontrado.");
            caderno.Desfazer(registro, await cadernos.HaMaisNovoAsync(registro, cancellationToken), agora);
            if (registro.Tipo == EnumTipoRegistro.MudancaDeProximoPasso) await CancelarLembretesDoPassoAsync(projetoId, cancellationToken);
        }, cancellationToken);

    /// <summary>O lembrete é do passo que valia: mudou ou concluiu, ele não sai mais.</summary>
    private async Task CancelarLembretesDoPassoAsync(Guid projetoId, CancellationToken cancellationToken)
    {
        foreach (var lembrete in await lembretes.ListarAgendadosDoPassoAsync(projetoId, cancellationToken)) lembrete.Cancelar();
    }

    private void Guardar(RegistroDoCaderno? registro)
    {
        if (registro is not null) cadernos.AdicionarRegistro(registro);
    }

    private async Task<Resultado<CadernoDto>> ExecutarAsync(Guid projetoId, Func<Caderno, DateTime, Task>? mudanca, CancellationToken cancellationToken)
    {
        var projeto = await projetos.ObterAsync(projetoId, cancellationToken);
        var caderno = projeto is null ? null : await cadernos.ObterAsync(projetoId, cancellationToken);
        if (projeto is null || caderno is null)
            return Resultado<CadernoDto>.Falha(CodigosDeErro.NaoEncontrado, "Projeto não encontrado.");

        try
        {
            if (mudanca is not null)
            {
                await mudanca(caderno, relogio.GetUtcNow().UtcDateTime);
                await unidadeDeTrabalho.SalvarAsync(cancellationToken);
            }
        }
        catch (DominioException ex)
        {
            return TradutorDeErros.Traduzir<CadernoDto>(ex);
        }

        var registros = await cadernos.ListarRegistrosAsync(projetoId, cancellationToken);
        return Resultado<CadernoDto>.Ok(new CadernoDto(
            projeto.Id, projeto.Nome, caderno.Situacao, CadernoAdapter.ConverterPasso(caderno.ProximoPasso), registros.Select(Mapear).ToList()));
    }

    private static RegistroDto Mapear(RegistroDoCaderno r) => new(
        r.Id, r.Tipo, r.Texto, r.Motivo, r.Url, r.SituacaoAnterior, r.SituacaoNova,
        r.PassoAnterior is null ? null : new ProximoPassoDto(r.PassoAnterior, r.DataAnterior),
        r.PassoNovo is null ? null : new ProximoPassoDto(r.PassoNovo, r.DataNova),
        r.Origem, r.OrigemNome, r.CriadoEm, r.DesfeitoEm);
}
