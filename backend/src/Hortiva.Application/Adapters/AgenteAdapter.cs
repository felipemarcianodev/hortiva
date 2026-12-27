using Hortiva.Application.Dtos;
using Hortiva.Application.Mcp;
using Hortiva.Domain.Entities;
using Hortiva.Domain.Enums;
using Hortiva.Domain.Services;

namespace Hortiva.Application.Adapters;

internal static class AgenteAdapter
{
    public static TokenDeAgenteDto ConverterToken(TokenDeAgente t, DateTime agora) =>
        new(t.Id, t.Nome, t.Prefixo, t.Escopo, t.CriadoEm, t.ExpiraEm, t.UltimoUsoEm, t.RevogadoEm, t.VerificarValidade(agora));

    public static ChamadaDeAgenteDto ConverterChamada(ChamadaDeAgente c) =>
        new(c.Id, c.TokenNome, c.Ferramenta, c.ProjetoId, c.Sucesso, c.Mensagem, c.DuracaoMs, c.CriadoEm);

    public static TokenInformado ConverterRequisicao(CriarTokenRequest r) => new(r.Nome, r.Escopo, r.ValidadeEmDias);

    public static AgenteAutenticado ConverterAgente(TokenDeAgente t) => new(t.Id, t.Nome, t.Escopo >= EnumEscopoDoAgente.Caderno);

    /// <summary>O token do cabeçalho Authorization, ou nulo quando o esquema não é Bearer.</summary>
    public static string? ExtrairToken(string? autorizacao)
    {
        const string esquema = "Bearer ";
        return autorizacao?.StartsWith(esquema, StringComparison.OrdinalIgnoreCase) == true ? autorizacao[esquema.Length..].Trim() : null;
    }
}
