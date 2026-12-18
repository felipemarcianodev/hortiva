using System.Text.Json;

namespace Hortiva.Application.Dtos;

public sealed record LojaDto(Guid Id, string Nome, int Ordem);

public sealed record RenomearLojaRequest(string? Nome);

public sealed record ConsultarPrecosRequest(string?[]? Chaves);

/// <summary>Preços de um item. O índice de <see cref="Valores"/> é a ordem da loja menos um; sem preço, nulo.</summary>
public sealed record PrecoDoItemDto(string Chave, decimal?[] Valores);

public sealed record DefinirPrecoRequest(string? Chave, string? Nome, string? Unidade, Guid? LojaId, JsonElement Valor);

/// <summary>O <c>quotes</c> do protótipo: <c>stores</c> (três nomes) e <c>prices</c> (<c>{ chave: [v1, v2, v3] }</c>).</summary>
public sealed record ImportarPrecosRequest(JsonElement Stores, JsonElement Prices);

public sealed record ImportacaoDePrecosDto(int PrecosCriados, int LojasRenomeadas);
