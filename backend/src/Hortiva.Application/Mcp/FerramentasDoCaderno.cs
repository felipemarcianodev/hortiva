using System.Globalization;
using System.Text.Json.Nodes;
using Hortiva.Application.Common;
using Hortiva.Application.Dtos;
using Hortiva.Application.Services;
using Hortiva.Domain.Enums;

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

    private static readonly Dictionary<string, EnumSituacaoProjeto> Situacoes = new()
    {
        ["ideia"] = EnumSituacaoProjeto.Ideia,
        ["ativo"] = EnumSituacaoProjeto.Ativo,
        ["parado"] = EnumSituacaoProjeto.Parado,
        ["concluido"] = EnumSituacaoProjeto.Concluido,
    };

    private static readonly Dictionary<string, EnumTipoRegistro> Tipos = new()
    {
        ["anotacao"] = EnumTipoRegistro.Anotacao,
        ["decisao"] = EnumTipoRegistro.Decisao,
        ["link"] = EnumTipoRegistro.Link,
    };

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
                Esquema([], ("situacao", Opcoes(Situacoes.Keys, "Só os projetos nesta situação.")), ("busca", Campo("Parte do nome."))),
                ListarAsync),
            new("ler_caderno", "Lê o caderno de um projeto: situação, próximo passo e registros, do mais novo para o mais antigo. Os desfeitos ficam de fora.", false,
                Esquema(["projetoId"], ("projetoId", Campo("Id vindo de listar_projetos.")),
                    ("limite", new JsonObject { ["type"] = "integer", ["minimum"] = 1, ["maximum"] = RegistrosMaximo, ["description"] = $"Quantos registros trazer (padrão {RegistrosPadrao})." })),
                LerAsync),
            new("criar_ideia", "Cria um projeto do tipo ideia, só com o nome e sem montagem 3D. Confira antes, com listar_projetos, se ele já existe.", true,
                Esquema(["nome"], ("nome", Campo("Nome da ideia, até 200 caracteres."))),
                CriarIdeiaAsync),
            new("acrescentar_registro", "Acrescenta uma anotação, uma decisão (com o motivo) ou um link ao caderno.", true,
                Esquema(["projetoId", "tipo"], ("projetoId", Campo("Id do projeto.")), ("tipo", Opcoes(Tipos.Keys, "Tipo do registro.")),
                    ("texto", Campo("O texto da anotação ou da decisão, até 4.000 caracteres; no link, a descrição (opcional).")),
                    ("motivo", Campo("Só na decisão, e obrigatório nela.")), ("url", Campo("Só no link: endereço http ou https."))),
                AcrescentarAsync),
            new("mudar_situacao", "Muda a situação do projeto.", true,
                Esquema(["projetoId", "situacao"], ("projetoId", Campo("Id do projeto.")), ("situacao", Opcoes(Situacoes.Keys, "Situação nova."))),
                MudarSituacaoAsync),
            new("definir_proximo_passo", "Define o próximo passo do projeto, com data opcional. Substitui o atual, que continua no histórico. Texto vazio tira o próximo passo.", true,
                Esquema(["projetoId", "texto"], ("projetoId", Campo("Id do projeto.")), ("texto", Campo("O que fazer, até 300 caracteres.")),
                    ("data", new JsonObject { ["type"] = "string", ["format"] = "date", ["description"] = "Data no formato AAAA-MM-DD." })),
                DefinirPassoAsync),
        ];
    }

    internal static Guid? LerId(JsonObject args) => Guid.TryParse(ServidorMcp.Texto(args["projetoId"]), out var id) ? id : null;

    private async Task<RespostaDaFerramenta> ListarAsync(JsonObject args, AgenteAutenticado agente, CancellationToken ct)
    {
        EnumSituacaoProjeto? situacao = null;
        if (args["situacao"] is not null)
        {
            if (!Ler(Situacoes, args["situacao"], out var lida)) return SituacaoInvalida();
            situacao = lida;
        }

        var busca = ServidorMcp.Texto(args["busca"])?.Trim();
        var lista = (await _projetos.ListarAsync(ct)).Valor!
            .Where(p => situacao is null || p.Situacao == situacao)
            .Where(p => string.IsNullOrEmpty(busca)
                || CultureInfo.InvariantCulture.CompareInfo.IndexOf(p.Nome, busca, CompareOptions.IgnoreCase | CompareOptions.IgnoreNonSpace) >= 0);
        return new(new JsonObject
        {
            ["projetos"] = new JsonArray(lista.Select(p => (JsonNode)Resumo(p.Id, p.Nome, p.Situacao, p.ProximoPasso)).ToArray()),
        }, null);
    }

    private async Task<RespostaDaFerramenta> LerAsync(JsonObject args, AgenteAutenticado agente, CancellationToken ct)
    {
        if (LerId(args) is not { } id) return IdInvalido();
        var limite = args["limite"] is JsonValue v && v.TryGetValue<int>(out var n) ? Math.Clamp(n, 1, RegistrosMaximo) : RegistrosPadrao;
        var resultado = await _cadernos.AbrirAsync(id, ct);
        if (!resultado.Sucesso) return RespostaDaFerramenta.Falha(resultado.Erro!.Mensagem);

        var caderno = resultado.Valor!;
        var valendo = caderno.Registros.Where(r => r.DesfeitoEm is null).ToList();
        var dados = Resumo(caderno.ProjetoId, caderno.Nome, caderno.Situacao, caderno.ProximoPasso);
        dados["registros"] = new JsonArray(valendo.Take(limite).Select(r => (JsonNode)Registro(r)).ToArray());
        dados["totalDeRegistros"] = valendo.Count;
        return new(dados, null, id);
    }

    private async Task<RespostaDaFerramenta> CriarIdeiaAsync(JsonObject args, AgenteAutenticado agente, CancellationToken ct)
    {
        var resultado = await _projetos.CriarIdeiaAsync(new CriarIdeiaRequest(ServidorMcp.Texto(args["nome"])), AutorDaGravacao.Agente(agente.Nome), ct);
        return resultado.Sucesso
            ? new(Resumo(resultado.Valor!.Id, resultado.Valor.Nome, EnumSituacaoProjeto.Ideia, null), null, resultado.Valor.Id)
            : RespostaDaFerramenta.Falha(resultado.Erro!.Mensagem);
    }

    private Task<RespostaDaFerramenta> AcrescentarAsync(JsonObject args, AgenteAutenticado agente, CancellationToken ct) =>
        GravarAsync(args, id => Ler(Tipos, args["tipo"], out var tipo)
            ? _cadernos.AcrescentarAsync(id, new AcrescentarRegistroRequest(tipo, ServidorMcp.Texto(args["texto"]), ServidorMcp.Texto(args["motivo"]), ServidorMcp.Texto(args["url"])),
                AutorDaGravacao.Agente(agente.Nome), ct)
            : Invalido("O tipo deve ser anotacao, decisao ou link."));

    private Task<RespostaDaFerramenta> MudarSituacaoAsync(JsonObject args, AgenteAutenticado agente, CancellationToken ct) =>
        GravarAsync(args, id => Ler(Situacoes, args["situacao"], out var situacao)
            ? _cadernos.MudarSituacaoAsync(id, new MudarSituacaoRequest(situacao), AutorDaGravacao.Agente(agente.Nome), ct)
            : Invalido(SituacaoInvalida().Erro!));

    private Task<RespostaDaFerramenta> DefinirPassoAsync(JsonObject args, AgenteAutenticado agente, CancellationToken ct) =>
        GravarAsync(args, id =>
        {
            // Sem o texto, o pedido pode ser engano: só o texto vazio, mandado de propósito, tira o próximo passo.
            if (ServidorMcp.Texto(args["texto"]) is not { } texto) return Invalido("O texto é obrigatório. Para tirar o próximo passo, mande um texto vazio.");
            DateOnly? data = null;
            if (args["data"] is not null)
            {
                if (!DateOnly.TryParseExact(ServidorMcp.Texto(args["data"]), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var lida))
                    return Invalido("A data deve estar no formato AAAA-MM-DD.");
                data = lida;
            }
            return _cadernos.DefinirProximoPassoAsync(id, new DefinirProximoPassoRequest(texto, data), AutorDaGravacao.Agente(agente.Nome), ct);
        });

    private static async Task<RespostaDaFerramenta> GravarAsync(JsonObject args, Func<Guid, Task<Resultado<CadernoDto>>> gravar)
    {
        if (LerId(args) is not { } id) return IdInvalido();
        var resultado = await gravar(id);
        if (!resultado.Sucesso) return RespostaDaFerramenta.Falha(resultado.Erro!.Mensagem);
        var c = resultado.Valor!;
        return new(Resumo(c.ProjetoId, c.Nome, c.Situacao, c.ProximoPasso), null, id);
    }

    private static Task<Resultado<CadernoDto>> Invalido(string mensagem) =>
        Task.FromResult(Resultado<CadernoDto>.Falha(CodigosDeErro.Validacao, mensagem));

    private static RespostaDaFerramenta IdInvalido() => RespostaDaFerramenta.Falha("O projetoId deve ser um id vindo de listar_projetos.");

    private static RespostaDaFerramenta SituacaoInvalida() => RespostaDaFerramenta.Falha("A situação deve ser ideia, ativo, parado ou concluido.");

    private static bool Ler<T>(Dictionary<string, T> opcoes, JsonNode? no, out T valor) => opcoes.TryGetValue(ServidorMcp.Texto(no) ?? string.Empty, out valor!);

    private static JsonObject Resumo(Guid id, string nome, EnumSituacaoProjeto situacao, ProximoPassoDto? passo) => new()
    {
        ["projetoId"] = id.ToString(),
        ["nome"] = nome,
        ["situacao"] = NomeDa(situacao),
        ["proximoPasso"] = Passo(passo),
    };

    private static JsonObject? Passo(ProximoPassoDto? p) =>
        p is null ? null : new JsonObject { ["texto"] = p.Texto, ["data"] = p.Data?.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture) };

    private static string? NomeDa(EnumSituacaoProjeto? situacao) => situacao is null ? null : Situacoes.First(s => s.Value == situacao).Key;

    private static JsonObject Registro(RegistroDto r)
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
        if (r.Tipo == EnumTipoRegistro.MudancaDeSituacao) { o["de"] = NomeDa(r.SituacaoAnterior); o["para"] = NomeDa(r.SituacaoNova); }
        if (r.Tipo == EnumTipoRegistro.MudancaDeProximoPasso) { o["de"] = Passo(r.PassoAnterior); o["para"] = Passo(r.PassoNovo); }
        return o;
    }

    private static JsonObject Campo(string descricao) => new() { ["type"] = "string", ["description"] = descricao };

    private static JsonObject Opcoes(IEnumerable<string> valores, string descricao) =>
        new() { ["type"] = "string", ["enum"] = new JsonArray(valores.Select(v => (JsonNode)v).ToArray()), ["description"] = descricao };

    private static JsonObject Esquema(string[] obrigatorios, params (string Nome, JsonObject Esquema)[] campos)
    {
        var propriedades = new JsonObject();
        foreach (var (nome, esquema) in campos) propriedades[nome] = esquema;
        return new JsonObject
        {
            ["type"] = "object",
            ["properties"] = propriedades,
            ["required"] = new JsonArray(obrigatorios.Select(o => (JsonNode)o).ToArray()),
            ["additionalProperties"] = false,
        };
    }
}
