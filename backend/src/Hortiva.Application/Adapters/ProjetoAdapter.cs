using System.Text.Json;
using Hortiva.Application.Dtos;
using Hortiva.Domain.Entities;
using Hortiva.Domain.Enums;

namespace Hortiva.Application.Adapters;

internal static class ProjetoAdapter
{
    public static ProjetoDto ConverterProjeto(Projeto projeto) =>
        new(projeto.Id, projeto.Nome, projeto.Versao, JsonSerializer.Deserialize<JsonElement>(projeto.Dados), projeto.CriadoEm, projeto.AtualizadoEm);

    /// <summary>Projeto sem caderno conta como ativo.</summary>
    public static ProjetoResumoDto ConverterResumo(Projeto projeto, Caderno? caderno) =>
        new(projeto.Id, projeto.Nome, projeto.Versao, projeto.AtualizadoEm,
            caderno?.Situacao ?? EnumSituacaoProjeto.Ativo, CadernoAdapter.ConverterPasso(caderno?.ProximoPasso));

    public static VersaoResumoDto ConverterVersao(ProjetoVersao versao) => new(versao.Id, versao.Versao, versao.CriadoEm);
}
