using System.Text.Json;
using Hortiva.Domain.Entities;
using Hortiva.Domain.Exceptions;

namespace Hortiva.Domain.Services;

/// <summary>Cria um projeto a partir do JSON exportado pelo protótipo, validando só o contrato mínimo.</summary>
public class ProjetoImportacaoService
{
    public const string NomePadrao = "Projeto importado";

    public Projeto Importar(string? nome, string dadosJson, DateTime agoraUtc, Guid? donoId = null)
    {
        ValidarContrato(dadosJson);
        var nomeFinal = string.IsNullOrWhiteSpace(nome) ? NomePadrao : nome;
        return Projeto.Criar(nomeFinal, dadosJson, agoraUtc, donoId);
    }

    /// <summary>O JSON precisa ser um objeto, com <c>objs</c> array e <c>cfg</c> objeto. Campos extras são mantidos.</summary>
    public static void ValidarContrato(string dadosJson)
    {
        JsonDocument documento;
        try
        {
            documento = JsonDocument.Parse(dadosJson);
        }
        catch (JsonException)
        {
            throw new ContratoInvalidoException("Os dados do projeto não são um JSON válido.");
        }

        using (documento)
        {
            var raiz = documento.RootElement;
            if (raiz.ValueKind != JsonValueKind.Object)
                throw new ContratoInvalidoException("Os dados do projeto devem ser um objeto JSON.");
            if (!raiz.TryGetProperty("objs", out var objs) || objs.ValueKind != JsonValueKind.Array)
                throw new ContratoInvalidoException("O campo 'objs' deve ser uma lista.");
            if (!raiz.TryGetProperty("cfg", out var cfg) || cfg.ValueKind != JsonValueKind.Object)
                throw new ContratoInvalidoException("O campo 'cfg' deve ser um objeto.");
        }
    }
}
