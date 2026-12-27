using System.Globalization;
using System.Text.Json.Nodes;
using Hortiva.Application.Common;
using Hortiva.Application.Dtos;
using Hortiva.Application.Services;
using Hortiva.Domain.Enums;
using static Hortiva.Application.Mcp.CadernoMcpAdapter;
using static Hortiva.Application.Mcp.EsquemaMcp;

namespace Hortiva.Application.Mcp;

/// <summary>Resultado de uma ferramenta: os dados ou a mensagem de erro, em português, para o agente.</summary>
public sealed record RespostaDaFerramenta(JsonObject? Dados, string? Erro, Guid? ProjetoId = null)
{
    public static RespostaDaFerramenta Falha(string erro) => new(null, erro);
}

/// <param name="Grava">Exige um token que registra no caderno.</param>
public sealed record FerramentaMcp(
    string Nome, string Descricao, bool Grava, JsonObject Esquema,
    Func<JsonObject, AgenteAutenticado, CancellationToken, Task<RespostaDaFerramenta>> Executar);

/// <summary>
/// As ferramentas do MCP. Passam pelos mesmos serviços da tela, com as mesmas regras, e alcançam só o caderno: nenhuma exclui,
/// desfaz ou mexe na montagem, no catálogo ou em configuração (ADR-008).
/// </summary>
public class FerramentasDoCaderno
{
    private const int RegistrosPadrao = 30;
    private const int RegistrosMaximo = 100;

    private readonly IProjetoAppService _projetos;
    private readonly ICadernoAppService _cadernos;

    public IReadOnlyList<FerramentaMcp> Todas { get; }

    public FerramentasDoCaderno(IProjetoAppService projetos, ICadernoAppService cadernos)
    {
        _projetos = projetos;
        _cadernos = cadernos;
        Todas =
        [
            new("listar_projetos", "Lista os projetos e as ideias, com situação e próximo passo.", false,
                MontarEsquema([], ("situacao", DescreverOpcoes(Situacoes.Keys, "Só os projetos nesta situação.")), ("busca", DescreverCampo("Parte do nome."))),
                ListarProjetosAsync),
            new("ler_caderno", "Lê o caderno de um projeto: situação, próximo passo e registros, do mais novo para o mais antigo. Os desfeitos ficam de fora.", false,
                MontarEsquema(["projetoId"], ("projetoId", DescreverCampo("Id vindo de listar_projetos.")),
                    ("limite", new JsonObject { ["type"] = "integer", ["minimum"] = 1, ["maximum"] = RegistrosMaximo, ["description"] = $"Quantos registros trazer (padrão {RegistrosPadrao})." })),
                LerCadernoAsync),
            new("criar_ideia", "Cria um projeto do tipo ideia, só com o nome e sem montagem 3D. Confira antes, com listar_projetos, se ele já existe.", true,
                MontarEsquema(["nome"], ("nome", DescreverCampo("Nome da ideia, até 200 caracteres."))),
                CriarIdeiaAsync),
            new("acrescentar_registro", "Acrescenta uma anotação, uma decisão (com o motivo) ou um link ao caderno.", true,
                MontarEsquema(["projetoId", "tipo"], ("projetoId", DescreverCampo("Id do projeto.")), ("tipo", DescreverOpcoes(Tipos.Keys, "Tipo do registro.")),
                    ("texto", DescreverCampo("O texto da anotação ou da decisão, até 4.000 caracteres; no link, a descrição (opcional).")),
                    ("motivo", DescreverCampo("Só na decisão, e obrigatório nela.")), ("url", DescreverCampo("Só no link: endereço http ou https."))),
                AcrescentarRegistroAsync),
            new("mudar_situacao", "Muda a situação do projeto.", true,
                MontarEsquema(["projetoId", "situacao"], ("projetoId", DescreverCampo("Id do projeto.")), ("situacao", DescreverOpcoes(Situacoes.Keys, "Situação nova."))),
                MudarSituacaoAsync),
            new("definir_proximo_passo", "Define o próximo passo do projeto, com data opcional. Substitui o atual, que continua no histórico. Texto vazio tira o próximo passo.", true,
                MontarEsquema(["projetoId", "texto"], ("projetoId", DescreverCampo("Id do projeto.")), ("texto", DescreverCampo("O que fazer, até 300 caracteres.")),
                    ("data", new JsonObject { ["type"] = "string", ["format"] = "date", ["description"] = "Data no formato AAAA-MM-DD." })),
                DefinirPassoAsync),
        ];
    }

    internal static Guid? LerId(JsonObject args) => Guid.TryParse(JsonRpc.LerTexto(args["projetoId"]), out var id) ? id : null;

    private async Task<RespostaDaFerramenta> ListarProjetosAsync(JsonObject args, AgenteAutenticado agente, CancellationToken ct)
    {
        EnumSituacaoProjeto? situacao = null;
        if (args["situacao"] is not null)
        {
            if (!TentarLer(Situacoes, args["situacao"], out var lida)) return RecusarSituacao();
            situacao = lida;
        }

        var busca = JsonRpc.LerTexto(args["busca"])?.Trim();
        var lista = (await _projetos.ListarAsync(ct)).Valor!
            .Where(p => situacao is null || p.Situacao == situacao)
            .Where(p => string.IsNullOrEmpty(busca)
                || CultureInfo.InvariantCulture.CompareInfo.IndexOf(p.Nome, busca, CompareOptions.IgnoreCase | CompareOptions.IgnoreNonSpace) >= 0);
        return new(new JsonObject
        {
            ["projetos"] = new JsonArray(lista.Select(p => (JsonNode)ConverterResumo(p.Id, p.Nome, p.Situacao, p.ProximoPasso)).ToArray()),
        }, null);
    }

    private async Task<RespostaDaFerramenta> LerCadernoAsync(JsonObject args, AgenteAutenticado agente, CancellationToken ct)
    {
        if (LerId(args) is not { } id) return RecusarId();
        var limite = args["limite"] is JsonValue v && v.TryGetValue<int>(out var n) ? Math.Clamp(n, 1, RegistrosMaximo) : RegistrosPadrao;
        var resultado = await _cadernos.AbrirAsync(id, ct);
        if (!resultado.Sucesso) return RespostaDaFerramenta.Falha(resultado.Erro!.Mensagem);

        var caderno = resultado.Valor!;
        var valendo = caderno.Registros.Where(r => r.DesfeitoEm is null).ToList();
        var dados = ConverterResumo(caderno.ProjetoId, caderno.Nome, caderno.Situacao, caderno.ProximoPasso);
        dados["registros"] = new JsonArray(valendo.Take(limite).Select(r => (JsonNode)ConverterRegistro(r)).ToArray());
        dados["totalDeRegistros"] = valendo.Count;
        return new(dados, null, id);
    }

    private async Task<RespostaDaFerramenta> CriarIdeiaAsync(JsonObject args, AgenteAutenticado agente, CancellationToken ct)
    {
        var resultado = await _projetos.CriarIdeiaAsync(new CriarIdeiaRequest(JsonRpc.LerTexto(args["nome"])), AutorDaGravacao.IdentificarAgente(agente.Nome), ct);
        return resultado.Sucesso
            ? new(ConverterResumo(resultado.Valor!.Id, resultado.Valor.Nome, EnumSituacaoProjeto.Ideia, null), null, resultado.Valor.Id)
            : RespostaDaFerramenta.Falha(resultado.Erro!.Mensagem);
    }

    private Task<RespostaDaFerramenta> AcrescentarRegistroAsync(JsonObject args, AgenteAutenticado agente, CancellationToken ct) =>
        GravarAsync(args, id => TentarLer(Tipos, args["tipo"], out var tipo)
            ? _cadernos.AcrescentarAsync(id, new AcrescentarRegistroRequest(tipo, JsonRpc.LerTexto(args["texto"]), JsonRpc.LerTexto(args["motivo"]), JsonRpc.LerTexto(args["url"])),
                AutorDaGravacao.IdentificarAgente(agente.Nome), ct)
            : RecusarEntrada("O tipo deve ser anotacao, decisao ou link."));

    private Task<RespostaDaFerramenta> MudarSituacaoAsync(JsonObject args, AgenteAutenticado agente, CancellationToken ct) =>
        GravarAsync(args, id => TentarLer(Situacoes, args["situacao"], out var situacao)
            ? _cadernos.MudarSituacaoAsync(id, new MudarSituacaoRequest(situacao), AutorDaGravacao.IdentificarAgente(agente.Nome), ct)
            : RecusarEntrada(RecusarSituacao().Erro!));

    private Task<RespostaDaFerramenta> DefinirPassoAsync(JsonObject args, AgenteAutenticado agente, CancellationToken ct) =>
        GravarAsync(args, id =>
        {
            // Sem o texto, o pedido pode ser engano: só o texto vazio, mandado de propósito, tira o próximo passo.
            if (JsonRpc.LerTexto(args["texto"]) is not { } texto) return RecusarEntrada("O texto é obrigatório. Para tirar o próximo passo, mande um texto vazio.");
            DateOnly? data = null;
            if (args["data"] is not null)
            {
                if (!DateOnly.TryParseExact(JsonRpc.LerTexto(args["data"]), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var lida))
                    return RecusarEntrada("A data deve estar no formato AAAA-MM-DD.");
                data = lida;
            }
            return _cadernos.DefinirProximoPassoAsync(id, new DefinirProximoPassoRequest(texto, data), AutorDaGravacao.IdentificarAgente(agente.Nome), ct);
        });

    private static async Task<RespostaDaFerramenta> GravarAsync(JsonObject args, Func<Guid, Task<Resultado<CadernoDto>>> gravar)
    {
        if (LerId(args) is not { } id) return RecusarId();
        var resultado = await gravar(id);
        if (!resultado.Sucesso) return RespostaDaFerramenta.Falha(resultado.Erro!.Mensagem);
        var c = resultado.Valor!;
        return new(ConverterResumo(c.ProjetoId, c.Nome, c.Situacao, c.ProximoPasso), null, id);
    }

    private static Task<Resultado<CadernoDto>> RecusarEntrada(string mensagem) =>
        Task.FromResult(Resultado<CadernoDto>.Falha(CodigosDeErro.Validacao, mensagem));

    private static RespostaDaFerramenta RecusarId() => RespostaDaFerramenta.Falha("O projetoId deve ser um id vindo de listar_projetos.");

    private static RespostaDaFerramenta RecusarSituacao() => RespostaDaFerramenta.Falha("A situação deve ser ideia, ativo, parado ou concluido.");
}
