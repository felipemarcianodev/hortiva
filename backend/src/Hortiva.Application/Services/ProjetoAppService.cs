using FluentValidation;
using Hortiva.Application.Adapters;
using Hortiva.Application.Common;
using Hortiva.Application.Dtos;
using Hortiva.Application.Validators;
using Hortiva.Domain.Entities;
using Hortiva.Domain.Interfaces;
using Hortiva.Domain.Services;

namespace Hortiva.Application.Services;

/// <summary>
/// Casos de uso de projeto: valida a entrada, chama o domínio, grava e converte a resposta. Corpo ausente é conferido como requisição
/// vazia, para a resposta apontar o primeiro campo que falta.
/// </summary>
public class ProjetoAppService(
    IProjetoRepositorio projetos,
    IProjetoVersaoRepositorio versoes,
    ICadernoRepositorio cadernos,
    ProjetoService servicoProjetos,
    PrecoService servicoPrecos,
    IUnidadeDeTrabalho unidadeDeTrabalho,
    IValidator<CriarProjetoRequest> validadorCriacao,
    IValidator<CriarIdeiaRequest> validadorIdeia,
    IValidator<SalvarProjetoRequest> validadorSalvamento,
    IValidator<ImportarProjetoRequest> validadorImportacao,
    IValidator<RestaurarVersaoRequest> validadorRestauracao) : IProjetoAppService
{
    public Task<Resultado<IReadOnlyList<ProjetoResumoDto>>> ListarAsync(CancellationToken cancellationToken = default) =>
        CasoUso.ExecutarAsync<IReadOnlyList<ProjetoResumoDto>>(async () =>
        {
            var lista = await projetos.ListarAsync(cancellationToken);
            var porProjeto = (await cadernos.ListarAsync(cancellationToken)).ToDictionary(c => c.ProjetoId);
            return lista.Select(p => ProjetoAdapter.ConverterResumo(p, porProjeto.GetValueOrDefault(p.Id))).ToList();
        });

    public Task<Resultado<ProjetoDto>> AbrirAsync(Guid id, CancellationToken cancellationToken = default) =>
        CasoUso.ExecutarAsync(async () => ProjetoAdapter.ConverterProjeto(await servicoProjetos.ObterProjetoAsync(id, cancellationToken)));

    public Task<Resultado<ProjetoDto>> CriarAsync(CriarProjetoRequest? requisicao, CancellationToken cancellationToken = default) =>
        CasoUso.ExecutarAsync(async () =>
        {
            var dados = validadorCriacao.Exigir(requisicao ?? new CriarProjetoRequest(null, default));
            return await GravarAsync(servicoProjetos.CriarProjeto(dados.Nome!, dados.Dados.GetRawText()), cancellationToken);
        });

    public Task<Resultado<ProjetoDto>> CriarIdeiaAsync(CriarIdeiaRequest? requisicao, AutorDaGravacao autor, CancellationToken cancellationToken = default) =>
        CasoUso.ExecutarAsync(async () =>
        {
            var dados = validadorIdeia.Exigir(requisicao ?? new CriarIdeiaRequest(null));
            return await GravarAsync(servicoProjetos.CriarIdeia(dados.Nome!, autor.Origem), cancellationToken);
        });

    public Task<Resultado<ProjetoDto>> SalvarAsync(Guid id, SalvarProjetoRequest? requisicao, CancellationToken cancellationToken = default) =>
        CasoUso.ExecutarAsync(async () =>
        {
            var dados = validadorSalvamento.Exigir(requisicao ?? new SalvarProjetoRequest(null, default, null));
            var projeto = await servicoProjetos.SalvarProjetoAsync(id, dados.Nome!, dados.Dados.GetRawText(), dados.Versao!.Value, cancellationToken);
            return await GravarAsync(projeto, cancellationToken);
        });

    public Task<Resultado<ProjetoDto>> ImportarAsync(ImportarProjetoRequest? requisicao, CancellationToken cancellationToken = default) =>
        CasoUso.ExecutarAsync(async () =>
        {
            var dados = validadorImportacao.Exigir(requisicao ?? new ImportarProjetoRequest(null, default));
            var projeto = servicoProjetos.ImportarProjeto(dados.Nome, dados.Dados.GetRawText());
            // Os preços da cotação entram no catálogo global na mesma transação. Cotação ausente ou malformada é ignorada.
            if (CotacaoAdapter.ExtrairCotacao(dados.Dados) is { } cotacao) await servicoPrecos.ImportarCotacaoAsync(cotacao, cancellationToken);
            return await GravarAsync(projeto, cancellationToken);
        });

    public Task<Resultado<bool>> ExcluirAsync(Guid id, CancellationToken cancellationToken = default) =>
        CasoUso.ExecutarAsync(async () =>
        {
            await servicoProjetos.ExcluirProjetoAsync(id, cancellationToken);
            await unidadeDeTrabalho.SalvarAsync(cancellationToken);
            return true;
        });

    public Task<Resultado<IReadOnlyList<VersaoResumoDto>>> ListarVersoesAsync(Guid id, CancellationToken cancellationToken = default) =>
        CasoUso.ExecutarAsync<IReadOnlyList<VersaoResumoDto>>(async () =>
        {
            await servicoProjetos.ObterProjetoAsync(id, cancellationToken);
            return (await versoes.ListarVersoesAsync(id, cancellationToken)).Select(ProjetoAdapter.ConverterVersao).ToList();
        });

    public Task<Resultado<ProjetoDto>> RestaurarAsync(Guid id, Guid versaoId, RestaurarVersaoRequest? requisicao, CancellationToken cancellationToken = default) =>
        CasoUso.ExecutarAsync(async () =>
        {
            var dados = validadorRestauracao.Exigir(requisicao ?? new RestaurarVersaoRequest(null));
            var projeto = await servicoProjetos.RestaurarVersaoAsync(id, versaoId, dados.Versao!.Value, cancellationToken);
            return await GravarAsync(projeto, cancellationToken);
        });

    private async Task<ProjetoDto> GravarAsync(Projeto projeto, CancellationToken cancellationToken)
    {
        await unidadeDeTrabalho.SalvarAsync(cancellationToken);
        return ProjetoAdapter.ConverterProjeto(projeto);
    }
}
