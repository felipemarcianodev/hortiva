using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using Hortiva.Domain.Exceptions;

namespace Hortiva.Infra.Data.Servicos;

/// <summary>
/// Confere, na API do Backblaze, se a chave só lista, lê e grava, e só no bucket do backup. Uma chave que apaga deixaria quem
/// invadisse o computador destruir também as cópias.
/// </summary>
public static class PermissoesDaChaveB2
{
    private static readonly HttpClient Cliente = new(new SocketsHttpHandler { PooledConnectionLifetime = TimeSpan.FromMinutes(5), AllowAutoRedirect = false })
    {
        Timeout = TimeSpan.FromSeconds(20),
        MaxResponseContentBufferSize = 256 * 1024,
    };

    /// <summary>Gravar arquivo, listar e ler. Permissão nova do Backblaze fica de fora até ser avaliada.</summary>
    private static bool VerificarPermissao(string? p) => p == "writeFiles" || (p != "listKeys" && p is not null && (p.StartsWith("list") || p.StartsWith("read")));

    public static async Task ConferirAsync(string chaveId, string chave, string bucket, CancellationToken cancellationToken)
    {
        string corpo;
        try
        {
            using var pedido = new HttpRequestMessage(HttpMethod.Get, "https://api.backblazeb2.com/b2api/v4/b2_authorize_account");
            pedido.Headers.Authorization = new AuthenticationHeaderValue("Basic", Convert.ToBase64String(Encoding.UTF8.GetBytes($"{chaveId}:{chave}")));
            using var resposta = await Cliente.SendAsync(pedido, cancellationToken);
            if (!resposta.IsSuccessStatusCode)
                throw new FalhaNoBackupException($"O Backblaze recusou a chave ({(int)resposta.StatusCode}). Confira o ID e a chave.");
            corpo = await resposta.Content.ReadAsStringAsync(cancellationToken);
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException && !cancellationToken.IsCancellationRequested)
        {
            throw new FalhaNoBackupException("O Backblaze não respondeu. Confira a internet e tente de novo.");
        }

        if (ApontarProblema(corpo, bucket) is { } problema) throw new FalhaNoBackupException(problema);
    }

    /// <summary>Nulo quando a chave serve.</summary>
    public static string? ApontarProblema(string corpo, string bucket)
    {
        try
        {
            using var documento = JsonDocument.Parse(corpo);
            var permitido = documento.RootElement.GetProperty("apiInfo").GetProperty("storageApi").GetProperty("allowed");
            if (permitido.GetProperty("capabilities").EnumerateArray().Any(c => !VerificarPermissao(c.GetString())))
                return "A chave pode mais do que listar, ler e gravar. Crie uma só com listBuckets, listFiles, readFiles e writeFiles.";
            var buckets = permitido.TryGetProperty("buckets", out var lista) && lista.ValueKind == JsonValueKind.Array
                ? lista.EnumerateArray().Select(b => b.GetProperty("name").GetString()).ToList()
                : [];
            return buckets.Count == 1 && buckets[0] == bucket ? null : "A chave precisa valer só para o bucket do backup.";
        }
        catch (Exception ex) when (ex is JsonException or KeyNotFoundException or InvalidOperationException)
        {
            return "O Backblaze respondeu de um jeito inesperado, e não deu para conferir a chave.";
        }
    }
}
