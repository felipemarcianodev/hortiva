using Hortiva.Domain.Enums;

namespace Hortiva.Application.Dtos;

public sealed record TokenDeAgenteDto(
    Guid Id, string Nome, string Prefixo, EnumEscopoDoAgente Escopo, DateTime CriadoEm, DateTime ExpiraEm, DateTime? UltimoUsoEm, DateTime? RevogadoEm, bool Vale);

/// <summary><paramref name="Texto"/> é o token completo, mostrado só nesta resposta.</summary>
public sealed record TokenCriadoDto(TokenDeAgenteDto Token, string Texto);

public sealed record CriarTokenRequest(string? Nome, EnumEscopoDoAgente? Escopo, int? ValidadeEmDias);

public sealed record ChamadaDeAgenteDto(
    long Id, string TokenNome, string Ferramenta, Guid? ProjetoId, bool Sucesso, string? Mensagem, int DuracaoMs, DateTime CriadoEm);
