using System.ComponentModel;
using System.Diagnostics;
using System.Text.Json;
using Hortiva.Domain.Exceptions;
using Hortiva.Domain.Interfaces;
using Microsoft.Extensions.Logging;
using Npgsql;

namespace Hortiva.Infra.Data.Servicos;

public sealed record OpcoesDasFerramentas(string Conexao, string? BancoDoLogin, string? PastaDasChaves, string? EnderecoDeTeste);

/// <summary>
/// pg_dump e restic, sem shell e com o ambiente limpo: cada um recebe por variável só a senha que usa. A saída deles nunca vai para
/// o log nem para o motivo da falha, porque pode repetir credencial (molde do meus-cursos).
/// </summary>
public class FerramentasDeBackup(OpcoesDasFerramentas opcoes, ILogger<FerramentasDeBackup> logger) : IFerramentasDeBackup
{
    private const int RepositorioInexistente = 10;
    private const int SenhaErrada = 12;
    private static readonly string Pasta = Path.Combine(Path.GetTempPath(), "hortiva-backup");

    private readonly SemaphoreSlim _umaPorVez = new(1, 1);

    public void DescartarSobras()
    {
        try
        {
            Apagar();
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            logger.LogWarning("Não foi possível apagar as sobras de uma cópia interrompida ({Tipo})", ex.GetType().Name);
        }
    }

    /// <summary>Uma por vez: dois testes juntos num bucket vazio criariam o repositório duas vezes.</summary>
    public async Task VerificarAsync(DestinoDoBackup destino, CancellationToken cancellationToken = default)
    {
        await _umaPorVez.WaitAsync(cancellationToken);
        try
        {
            await AbrirOuCriarAsync(destino, cancellationToken);
        }
        finally
        {
            _umaPorVez.Release();
        }
    }

    private async Task AbrirOuCriarAsync(DestinoDoBackup destino, CancellationToken cancellationToken)
    {
        if (destino.Endereco != opcoes.EnderecoDeTeste)
            await PermissoesDaChaveB2.ConferirAsync(destino.ChaveId, destino.Chave, destino.Bucket, cancellationToken);

        var prazo = TimeSpan.FromMinutes(3);
        var (codigo, _) = await RodarAsync("restic", ["cat", "config", "--no-lock", "--quiet"], MontarAmbiente(destino), prazo, cancellationToken);
        if (codigo == 0) return;
        if (codigo == SenhaErrada) throw new FalhaNoBackupException("A senha não abre as cópias que já estão neste bucket. Use a senha com que elas foram feitas.");
        if (codigo != RepositorioInexistente) throw new FalhaNoBackupException($"Não foi possível abrir o bucket (restic {codigo}). Confira o endereço, o bucket e a chave.");

        (codigo, _) = await RodarAsync("restic", ["init", "--quiet"], MontarAmbiente(destino), prazo, cancellationToken);
        if (codigo != 0) throw new FalhaNoBackupException($"Não foi possível gravar no bucket (restic {codigo}). Confira as permissões da chave.");
        logger.LogInformation("Repositório das cópias criado");
    }

    public async Task<ResumoDaCopia> CopiarAsync(DestinoDoBackup destino, CancellationToken cancellationToken = default)
    {
        try
        {
            Apagar();
            CriarPasta(Pasta);
            var conexao = new NpgsqlConnectionStringBuilder(opcoes.Conexao);
            await DespejarAsync(conexao, conexao.Database!, "hortiva.dump", cancellationToken);
            if (!string.IsNullOrEmpty(opcoes.BancoDoLogin)) await DespejarAsync(conexao, opcoes.BancoDoLogin, "keycloak.dump", cancellationToken);
            if (!string.IsNullOrEmpty(opcoes.PastaDasChaves))
            {
                var chaves = CriarPasta(Path.Combine(Pasta, "chaves"));
                foreach (var arquivo in Directory.EnumerateFiles(opcoes.PastaDasChaves, "*.xml")) File.Copy(arquivo, Path.Combine(chaves, Path.GetFileName(arquivo)));
            }

            var (codigo, saida) = await RodarAsync(
                "restic", ["backup", "--json", "--quiet", "--host", "hortiva", "--", Pasta], MontarAmbiente(destino), TimeSpan.FromHours(1), cancellationToken);
            if (codigo != 0) throw new FalhaNoBackupException($"O envio da cópia falhou (restic {codigo}). Confira a internet e o bucket.");
            return Resumir(saida) ?? throw new FalhaNoBackupException("O envio terminou sem confirmar a cópia.");
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            throw new FalhaNoBackupException("Não foi possível preparar os arquivos da cópia. Confira o espaço em disco.");
        }
        finally
        {
            Apagar();
        }
    }

    /// <summary>A última linha do --json é o resumo, com o ID da cópia.</summary>
    public static ResumoDaCopia? Resumir(string saida)
    {
        try
        {
            var linha = saida.Split('\n', StringSplitOptions.RemoveEmptyEntries).LastOrDefault(l => l.Contains("\"summary\""));
            if (linha is null) return null;
            using var documento = JsonDocument.Parse(linha);
            var r = documento.RootElement;
            return new ResumoDaCopia(r.GetProperty("snapshot_id").GetString()!, r.GetProperty("data_added").GetInt64(), r.GetProperty("total_bytes_processed").GetInt64());
        }
        catch (Exception ex) when (ex is JsonException or KeyNotFoundException or InvalidOperationException)
        {
            return null;
        }
    }

    private async Task DespejarAsync(NpgsqlConnectionStringBuilder c, string banco, string arquivo, CancellationToken cancellationToken)
    {
        var ambiente = MontarAmbienteBasico();
        ambiente["PGPASSWORD"] = c.Password ?? "";
        var destino = Path.Combine(Pasta, arquivo);
        // Sem compressão no pg_dump: o restic comprime e só envia o que mudou.
        var (codigo, _) = await RodarAsync(
            "pg_dump", ["--format=custom", "--compress=0", "--no-password", $"--host={c.Host}", $"--port={c.Port}", $"--username={c.Username}", $"--file={destino}", $"--dbname={banco}"],
            ambiente, TimeSpan.FromMinutes(20), cancellationToken);
        if (codigo != 0 || !File.Exists(destino)) throw new FalhaNoBackupException($"Não foi possível copiar o banco {banco} (pg_dump {codigo}).");
    }

    private static Dictionary<string, string> MontarAmbiente(DestinoDoBackup d)
    {
        var ambiente = MontarAmbienteBasico();
        var partes = new Uri(d.Endereco).Host.Split('.');
        ambiente["RESTIC_REPOSITORY"] = $"s3:{d.Endereco}/{d.Bucket}/hortiva";
        ambiente["RESTIC_PASSWORD"] = d.Senha;
        ambiente["AWS_ACCESS_KEY_ID"] = d.ChaveId;
        ambiente["AWS_SECRET_ACCESS_KEY"] = d.Chave;
        ambiente["AWS_DEFAULT_REGION"] = partes is ["s3", var regiao, "backblazeb2", "com"] ? regiao : "us-east-1";
        return ambiente;
    }

    private static Dictionary<string, string> MontarAmbienteBasico() => new()
    {
        ["PATH"] = Environment.GetEnvironmentVariable("PATH") ?? "/usr/local/bin:/usr/bin:/bin",
        ["HOME"] = Path.GetTempPath(),
        ["TMPDIR"] = Path.GetTempPath(),
    };

    private async Task<(int Codigo, string Saida)> RodarAsync(
        string programa, string[] argumentos, Dictionary<string, string> ambiente, TimeSpan prazo, CancellationToken cancellationToken)
    {
        var inicio = new ProcessStartInfo(programa, argumentos) { RedirectStandardInput = true, RedirectStandardOutput = true, RedirectStandardError = true, UseShellExecute = false };
        inicio.Environment.Clear();
        foreach (var (nome, valor) in ambiente) inicio.Environment[nome] = valor;

        Process? processo;
        try
        {
            processo = Process.Start(inicio);
        }
        catch (Win32Exception)
        {
            processo = null;
        }
        if (processo is null) throw new FalhaNoBackupException($"O {programa} não está instalado. O backup funciona com a API rodando no Docker.");

        using (processo)
        {
            using var limite = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            limite.CancelAfter(prazo);
            try
            {
                processo.StandardInput.Close();
                var saida = processo.StandardOutput.ReadToEndAsync(limite.Token);
                // Lido para o processo não travar com o buffer cheio, e descartado.
                var erros = processo.StandardError.ReadToEndAsync(limite.Token);
                await Task.WhenAll(saida, erros);
                await processo.WaitForExitAsync(limite.Token);
                if (processo.ExitCode != 0) logger.LogWarning("O {Programa} terminou com o código {Codigo}", programa, processo.ExitCode);
                return (processo.ExitCode, await saida);
            }
            catch (OperationCanceledException)
            {
                if (!processo.HasExited) processo.Kill(entireProcessTree: true);
                cancellationToken.ThrowIfCancellationRequested();
                throw new FalhaNoBackupException($"O {programa} passou de {prazo.TotalMinutes:0} minutos e foi parado.");
            }
        }
    }

    private static string CriarPasta(string caminho)
    {
        if (OperatingSystem.IsWindows()) Directory.CreateDirectory(caminho);
        else Directory.CreateDirectory(caminho, UnixFileMode.UserRead | UnixFileMode.UserWrite | UnixFileMode.UserExecute);
        return caminho;
    }

    /// <summary>Os arquivos abertos só existem durante a cópia.</summary>
    private static void Apagar()
    {
        if (Directory.Exists(Pasta)) Directory.Delete(Pasta, recursive: true);
    }
}
