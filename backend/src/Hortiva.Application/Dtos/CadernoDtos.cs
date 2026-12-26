using Hortiva.Domain.Entities;
using Hortiva.Domain.Enums;

namespace Hortiva.Application.Dtos;

public sealed record ProximoPassoDto(string Texto, DateOnly? Data)
{
    public static ProximoPassoDto? De(ProximoPasso? passo) => passo is null ? null : new(passo.Texto, passo.Data);
}

public sealed record RegistroDto(
    Guid Id,
    EnumTipoRegistro Tipo,
    string? Texto,
    string? Motivo,
    string? Url,
    EnumSituacaoProjeto? SituacaoAnterior,
    EnumSituacaoProjeto? SituacaoNova,
    ProximoPassoDto? PassoAnterior,
    ProximoPassoDto? PassoNovo,
    EnumOrigemRegistro Origem,
    string? OrigemNome,
    DateTime CriadoEm,
    DateTime? DesfeitoEm);

public sealed record CadernoDto(
    Guid ProjetoId,
    string Nome,
    EnumSituacaoProjeto Situacao,
    ProximoPassoDto? ProximoPasso,
    IReadOnlyList<RegistroDto> Registros);

public sealed record CriarIdeiaRequest(string? Nome);

public sealed record MudarSituacaoRequest(EnumSituacaoProjeto? Situacao);

public sealed record DefinirProximoPassoRequest(string? Texto, DateOnly? Data);

/// <summary>Só anotação, decisão e link; as mudanças de situação e de próximo passo têm rota própria.</summary>
public sealed record AcrescentarRegistroRequest(EnumTipoRegistro? Tipo, string? Texto, string? Motivo, string? Url);
