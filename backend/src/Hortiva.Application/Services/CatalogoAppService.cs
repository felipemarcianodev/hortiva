using System.Text.Json;
using Hortiva.Application.Common;
using Hortiva.Application.Dtos;
using Hortiva.Domain.Entities;
using Hortiva.Domain.Interfaces;
using Hortiva.Domain.Services;

namespace Hortiva.Application.Services;

/// <summary>Casos de uso do catálogo global: lojas e preços compartilhados por todos os projetos.</summary>
public class CatalogoAppService(
    ILojaRepositorio lojas,
    ICatalogoRepositorio catalogo,
    IUnidadeDeTrabalho unidadeDeTrabalho,
    ImportadorDePrecos importador,
    TimeProvider relogio) : ICatalogoAppService
{
    public const int MaximoDeChavesNaConsulta = 5000;

    public async Task<Resultado<IReadOnlyList<LojaDto>>> ListarLojasAsync(CancellationToken cancellationToken = default)
    {
        var lista = await lojas.ListarAsync(cancellationToken);
        IReadOnlyList<LojaDto> dtos = lista.Select(MapearLoja).ToList();
        return Resultado<IReadOnlyList<LojaDto>>.Ok(dtos);
    }

    public async Task<Resultado<LojaDto>> RenomearLojaAsync(Guid id, RenomearLojaRequest? requisicao, CancellationToken cancellationToken = default)
    {
        var nome = Loja.NomeValido(requisicao?.Nome);
        if (nome is null)
            return Resultado<LojaDto>.Falha(CodigosDeErro.Validacao, $"O nome da loja deve ter de 1 a {Loja.TamanhoMaximoDoNome} caracteres.");

        var loja = await lojas.ObterAsync(id, cancellationToken);
        if (loja is null) return Resultado<LojaDto>.Falha(CodigosDeErro.NaoEncontrado, "Loja não encontrada.");

        loja.Renomear(nome);
        await unidadeDeTrabalho.SalvarAsync(cancellationToken);
        return Resultado<LojaDto>.Ok(MapearLoja(loja));
    }

    public async Task<Resultado<IReadOnlyList<PrecoDoItemDto>>> ConsultarPrecosAsync(ConsultarPrecosRequest? requisicao, CancellationToken cancellationToken = default)
    {
        if (requisicao?.Chaves is not { } chaves)
            return Resultado<IReadOnlyList<PrecoDoItemDto>>.Falha(CodigosDeErro.Validacao, "A lista de chaves é obrigatória.");
        if (chaves.Length > MaximoDeChavesNaConsulta)
            return Resultado<IReadOnlyList<PrecoDoItemDto>>.Falha(CodigosDeErro.Validacao, $"A consulta aceita até {MaximoDeChavesNaConsulta} chaves.");
        if (chaves.Any(c => !ItemCatalogo.ChaveValida(c)))
            return Resultado<IReadOnlyList<PrecoDoItemDto>>.Falha(CodigosDeErro.Validacao, $"Cada chave deve ter de 1 a {ItemCatalogo.TamanhoMaximoDaChave} caracteres.");

        var listaDeLojas = await lojas.ListarAsync(cancellationToken);
        var itens = (await catalogo.ListarPorChavesAsync(chaves.Distinct().ToList()!, cancellationToken)).ToDictionary(i => i.Chave);

        IReadOnlyList<PrecoDoItemDto> dtos = chaves
            .Select(chave => MapearPrecos(chave!, itens.GetValueOrDefault(chave!), listaDeLojas))
            .ToList();
        return Resultado<IReadOnlyList<PrecoDoItemDto>>.Ok(dtos);
    }

    public async Task<Resultado<PrecoDoItemDto>> DefinirPrecoAsync(DefinirPrecoRequest? requisicao, CancellationToken cancellationToken = default)
    {
        if (requisicao is null)
            return Resultado<PrecoDoItemDto>.Falha(CodigosDeErro.Validacao, "O corpo da requisição é obrigatório.");
        if (!ItemCatalogo.ChaveValida(requisicao.Chave))
            return Resultado<PrecoDoItemDto>.Falha(CodigosDeErro.Validacao, $"A chave do item deve ter de 1 a {ItemCatalogo.TamanhoMaximoDaChave} caracteres.");
        if (string.IsNullOrWhiteSpace(requisicao.Nome) || requisicao.Nome.Trim().Length > ItemCatalogo.TamanhoMaximoDoNome)
            return Resultado<PrecoDoItemDto>.Falha(CodigosDeErro.Validacao, $"O nome do item deve ter de 1 a {ItemCatalogo.TamanhoMaximoDoNome} caracteres.");
        if ((requisicao.Unidade?.Trim().Length ?? 0) > ItemCatalogo.TamanhoMaximoDaUnidade)
            return Resultado<PrecoDoItemDto>.Falha(CodigosDeErro.Validacao, $"A unidade deve ter até {ItemCatalogo.TamanhoMaximoDaUnidade} caracteres.");
        if (requisicao.LojaId is not { } lojaId)
            return Resultado<PrecoDoItemDto>.Falha(CodigosDeErro.Validacao, "A loja é obrigatória.");

        // Valor nulo, ausente ou texto vazio apaga o preço; qualquer outro valor precisa ser um número maior que zero.
        var apagar = requisicao.Valor.ValueKind is JsonValueKind.Undefined or JsonValueKind.Null
            || (requisicao.Valor.ValueKind == JsonValueKind.String && string.IsNullOrWhiteSpace(requisicao.Valor.GetString()));
        var valor = apagar ? null : PrecoImportacaoService.InterpretarValor(requisicao.Valor);
        if (!apagar && valor is null)
            return Resultado<PrecoDoItemDto>.Falha(CodigosDeErro.Validacao, "O valor deve ser um número maior que zero.");

        var listaDeLojas = await lojas.ListarAsync(cancellationToken);
        var loja = listaDeLojas.FirstOrDefault(l => l.Id == lojaId);
        if (loja is null) return Resultado<PrecoDoItemDto>.Falha(CodigosDeErro.NaoEncontrado, "Loja não encontrada.");

        var chave = requisicao.Chave!;
        var item = (await catalogo.ListarPorChavesAsync([chave], cancellationToken)).FirstOrDefault();
        if (item is null)
        {
            // Sem preço para apagar, não há motivo para criar o item.
            if (apagar) return Resultado<PrecoDoItemDto>.Ok(MapearPrecos(chave, null, listaDeLojas));
            item = ItemCatalogo.Criar(chave, requisicao.Nome, requisicao.Unidade);
            catalogo.AdicionarItem(item);
        }
        else
        {
            item.Descrever(requisicao.Nome, requisicao.Unidade);
        }

        var existente = item.Precos.FirstOrDefault(p => p.LojaId == loja.Id);
        var agora = relogio.GetUtcNow().UtcDateTime;
        if (apagar)
        {
            if (existente is not null) catalogo.RemoverPreco(existente);
        }
        else if (existente is not null)
        {
            existente.Atualizar(valor!.Value, agora);
        }
        else
        {
            catalogo.AdicionarPreco(Preco.Criar(item.Id, loja.Id, valor!.Value, agora));
        }

        await unidadeDeTrabalho.SalvarAsync(cancellationToken);

        // Relê o item para devolver o estado gravado, com os preços das três lojas.
        var salvo = (await catalogo.ListarPorChavesAsync([chave], cancellationToken)).FirstOrDefault();
        return Resultado<PrecoDoItemDto>.Ok(MapearPrecos(chave, salvo, listaDeLojas));
    }

    public async Task<Resultado<ImportacaoDePrecosDto>> ImportarPrecosAsync(ImportarPrecosRequest? requisicao, CancellationToken cancellationToken = default)
    {
        if (requisicao is null)
            return Resultado<ImportacaoDePrecosDto>.Falha(CodigosDeErro.Validacao, "O corpo da requisição é obrigatório.");
        if (ImportadorDePrecos.Extrair(requisicao.Stores, requisicao.Prices) is not { } entrada)
            return Resultado<ImportacaoDePrecosDto>.Falha(CodigosDeErro.Validacao,
                $"Os campos 'stores' (lista de nomes) e 'prices' (chave para lista de valores, até {ImportadorDePrecos.MaximoDeItens} itens) estão em formato inválido.");

        var resultado = await importador.PrepararAsync(entrada.Nomes, entrada.Precos, cancellationToken);
        await unidadeDeTrabalho.SalvarAsync(cancellationToken);
        return Resultado<ImportacaoDePrecosDto>.Ok(new ImportacaoDePrecosDto(resultado.PrecosCriados, resultado.LojasRenomeadas));
    }

    private static LojaDto MapearLoja(Loja loja) => new(loja.Id, loja.Nome, loja.Ordem);

    private static PrecoDoItemDto MapearPrecos(string chave, ItemCatalogo? item, IReadOnlyList<Loja> lojas)
    {
        var valores = new decimal?[Loja.Quantidade];
        if (item is not null)
        {
            foreach (var preco in item.Precos)
            {
                var loja = lojas.FirstOrDefault(l => l.Id == preco.LojaId);
                if (loja is not null && loja.Ordem >= 1 && loja.Ordem <= Loja.Quantidade) valores[loja.Ordem - 1] = preco.Valor;
            }
        }
        return new PrecoDoItemDto(chave, valores);
    }
}
