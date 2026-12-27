using System.Globalization;
using System.Text.Json.Nodes;
using Hortiva.Application.Dtos;
using Hortiva.Domain.Enums;

namespace Hortiva.Application.Mcp;

/// <summary>Converte o caderno para o JSON que o agente lê, e os nomes que ele manda para os enums.</summary>
internal static class CadernoMcpAdapter
{
    public static readonly Dictionary<string, EnumSituacaoProjeto> Situacoes = new()
    {
        ["ideia"] = EnumSituacaoProjeto.Ideia,
        ["ativo"] = EnumSituacaoProjeto.Ativo,
        ["parado"] = EnumSituacaoProjeto.Parado,
        ["concluido"] = EnumSituacaoProjeto.Concluido,
    };

    public static readonly Dictionary<string, EnumTipoRegistro> Tipos = new()
    {
        ["anotacao"] = EnumTipoRegistro.Anotacao,
        ["decisao"] = EnumTipoRegistro.Decisao,
        ["link"] = EnumTipoRegistro.Link,
    };

    public static bool TentarLer<T>(Dictionary<string, T> opcoes, JsonNode? no, out T valor) => opcoes.TryGetValue(JsonRpc.LerTexto(no) ?? string.Empty, out valor!);

    public static JsonObject ConverterResumo(Guid id, string nome, EnumSituacaoProjeto situacao, ProximoPassoDto? passo) => new()
    {
        ["projetoId"] = id.ToString(),
        ["nome"] = nome,
        ["situacao"] = NomearSituacao(situacao),
        ["proximoPasso"] = ConverterPasso(passo),
    };

    public static JsonObject? ConverterPasso(ProximoPassoDto? p) =>
        p is null ? null : new JsonObject { ["texto"] = p.Texto, ["data"] = p.Data?.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture) };

    public static string? NomearSituacao(EnumSituacaoProjeto? situacao) => situacao is null ? null : Situacoes.First(s => s.Value == situacao).Key;

    public static JsonObject ConverterRegistro(RegistroDto r)
    {
        var o = new JsonObject
        {
            ["tipo"] = r.Tipo switch
            {
                EnumTipoRegistro.MudancaDeSituacao => "mudanca_de_situacao",
                EnumTipoRegistro.MudancaDeProximoPasso => "mudanca_de_proximo_passo",
                _ => Tipos.First(t => t.Value == r.Tipo).Key,
            },
            ["criadoEm"] = r.CriadoEm.ToString("O", CultureInfo.InvariantCulture),
            ["origem"] = r.Origem == EnumOrigemRegistro.Mcp ? "agente" : "tela",
        };
        if (r.Texto is not null) o["texto"] = r.Texto;
        if (r.Motivo is not null) o["motivo"] = r.Motivo;
        if (r.Url is not null) o["url"] = r.Url;
        if (r.Tipo == EnumTipoRegistro.MudancaDeSituacao) { o["de"] = NomearSituacao(r.SituacaoAnterior); o["para"] = NomearSituacao(r.SituacaoNova); }
        if (r.Tipo == EnumTipoRegistro.MudancaDeProximoPasso) { o["de"] = ConverterPasso(r.PassoAnterior); o["para"] = ConverterPasso(r.PassoNovo); }
        return o;
    }
}
