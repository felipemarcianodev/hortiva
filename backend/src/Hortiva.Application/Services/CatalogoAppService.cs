using FluentValidation;
using Hortiva.Application.Adapters;
using Hortiva.Application.Common;
using Hortiva.Application.Dtos;
using Hortiva.Application.Validators;
using Hortiva.Domain.Interfaces;
using Hortiva.Domain.Services;

namespace Hortiva.Application.Services;

/// <summary>Casos de uso do catálogo global: lojas e preços compartilhados por todos os projetos.</summary>
public class CatalogoAppService(
    ILojaRepositorio lojas,
    ICatalogoRepositorio catalogo,
    LojaService servicoLojas,
    PrecoService servicoPrecos,
    IUnidadeDeTrabalho unidadeDeTrabalho,
    IValidator<RenomearLojaRequest> validadorLoja,
    IValidator<ConsultarPrecosRequest> validadorConsulta,
    IValidator<DefinirPrecoRequest> validadorPreco,
    IValidator<ImportarPrecosRequest> validadorImportacao) : ICatalogoAppService
{
    public Task<Resultado<IReadOnlyList<LojaDto>>> ListarLojasAsync(CancellationToken cancellationToken = default) =>
        CasoUso.ExecutarAsync<IReadOnlyList<LojaDto>>(async () =>
            (await lojas.ListarAsync(cancellationToken)).Select(PrecoAdapter.ConverterLoja).ToList());

    public Task<Resultado<LojaDto>> RenomearLojaAsync(Guid id, RenomearLojaRequest? requisicao, CancellationToken cancellationToken = default) =>
        CasoUso.ExecutarAsync(async () =>
        {
            var dados = validadorLoja.Exigir(requisicao ?? new RenomearLojaRequest(null));
            var loja = await servicoLojas.RenomearLojaAsync(id, dados.Nome!, cancellationToken);
            await unidadeDeTrabalho.SalvarAsync(cancellationToken);
            return PrecoAdapter.ConverterLoja(loja);
        });

    public Task<Resultado<IReadOnlyList<PrecoDoItemDto>>> ConsultarPrecosAsync(ConsultarPrecosRequest? requisicao, CancellationToken cancellationToken = default) =>
        CasoUso.ExecutarAsync<IReadOnlyList<PrecoDoItemDto>>(async () =>
        {
            var chaves = validadorConsulta.Exigir(requisicao ?? new ConsultarPrecosRequest(null)).Chaves!;
            var listaDeLojas = await lojas.ListarAsync(cancellationToken);
            var itens = (await catalogo.ListarItensAsync(chaves.Distinct().ToList()!, cancellationToken)).ToDictionary(i => i.Chave);
            return chaves.Select(chave => PrecoAdapter.ConverterItem(chave!, itens.GetValueOrDefault(chave!), listaDeLojas)).ToList();
        });

    public Task<Resultado<PrecoDoItemDto>> DefinirPrecoAsync(DefinirPrecoRequest? requisicao, CancellationToken cancellationToken = default) =>
        CasoUso.ExecutarAsync(async () =>
        {
            var preco = PrecoAdapter.ConverterRequisicao(validadorPreco.Exigir(requisicao));
            var item = await servicoPrecos.DefinirPrecoAsync(preco, cancellationToken);
            await unidadeDeTrabalho.SalvarAsync(cancellationToken);
            return PrecoAdapter.ConverterItem(preco.Chave, item, await lojas.ListarAsync(cancellationToken));
        });

    public Task<Resultado<ImportacaoDePrecosDto>> ImportarPrecosAsync(ImportarPrecosRequest? requisicao, CancellationToken cancellationToken = default) =>
        CasoUso.ExecutarAsync(async () =>
        {
            var dados = validadorImportacao.Exigir(requisicao);
            var cotacao = CotacaoAdapter.ConverterCotacao(dados.Stores, dados.Prices)!;
            var resultado = await servicoPrecos.ImportarCotacaoAsync(cotacao, cancellationToken);
            await unidadeDeTrabalho.SalvarAsync(cancellationToken);
            return new ImportacaoDePrecosDto(resultado.PrecosCriados, resultado.LojasRenomeadas);
        });
}
