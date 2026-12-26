using System.Text.Json;
using Hortiva.Domain.Enums;

namespace Hortiva.Application.Dtos;

public sealed record ProjetoResumoDto(Guid Id, string Nome, int Versao, DateTime AtualizadoEm, EnumSituacaoProjeto Situacao, ProximoPassoDto? ProximoPasso);

public sealed record ProjetoDto(Guid Id, string Nome, int Versao, JsonElement Dados, DateTime CriadoEm, DateTime AtualizadoEm);

public sealed record VersaoResumoDto(Guid Id, int Versao, DateTime CriadoEm);

public sealed record CriarProjetoRequest(string? Nome, JsonElement Dados);

public sealed record SalvarProjetoRequest(string? Nome, JsonElement Dados, int? Versao);

public sealed record ImportarProjetoRequest(string? Nome, JsonElement Dados);

public sealed record RestaurarVersaoRequest(int? Versao);
