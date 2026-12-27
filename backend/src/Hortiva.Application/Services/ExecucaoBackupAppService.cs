using Hortiva.Application.Common;
using Hortiva.Domain.Entities;
using Hortiva.Domain.Enums;
using Hortiva.Domain.Exceptions;
using Hortiva.Domain.Interfaces;
using Hortiva.Domain.Services;
using Microsoft.Extensions.Logging;

namespace Hortiva.Application.Services;

public class ExecucaoBackupAppService(
    IBackupRepositorio repositorio, ILembreteRepositorio lembretes, BackupService servicoBackup, EmailService servicoEmail, IFerramentasDeBackup ferramentas,
    IEnviadorDeEmail enviador, IUnidadeDeTrabalho unidadeDeTrabalho, TimeProvider relogio, ILogger<ExecucaoBackupAppService> logger) : IExecucaoBackupAppService
{
    public async Task MarcarInterrompidasAsync(CancellationToken cancellationToken = default)
    {
        ferramentas.DescartarSobras();
        if (await servicoBackup.MarcarInterrompidasAsync(cancellationToken)) await unidadeDeTrabalho.SalvarAsync(cancellationToken);
    }

    public async Task<bool> ExecutarPendenteAsync(CancellationToken cancellationToken = default)
    {
        if (await repositorio.ObterConfiguracaoAsync(cancellationToken) is not { } configuracao) return false;
        if (await servicoBackup.IniciarPendenteAsync(configuracao, cancellationToken) is not { } execucao) return false;
        await unidadeDeTrabalho.SalvarAsync(cancellationToken);

        await CopiarAsync(configuracao, execucao, cancellationToken);
        await unidadeDeTrabalho.SalvarAsync(cancellationToken);
        logger.LogInformation("Backup terminado: {Estado}", execucao.Estado);

        if (await servicoBackup.VerificarAvisoAsync(configuracao, execucao, cancellationToken)) await AvisarFalhaAsync(execucao.Motivo!, cancellationToken);
        return execucao.Estado == EnumEstadoDoBackup.Sucesso;
    }

    /// <summary>Faz a cópia e marca o resultado na execução, sem gravar.</summary>
    private async Task CopiarAsync(ConfiguracaoDeBackup configuracao, ExecucaoDeBackup execucao, CancellationToken cancellationToken)
    {
        try
        {
            var destino = servicoBackup.AbrirDestino(configuracao);
            await ferramentas.VerificarAsync(destino, cancellationToken);
            var copia = await ferramentas.CopiarAsync(destino, cancellationToken);
            execucao.Concluir(copia.CopiaId, copia.BytesNovos, copia.BytesTotais, relogio.ObterAgora());
        }
        catch (FalhaNoBackupException ex)
        {
            execucao.Falhar(ex.Message, relogio.ObterAgora());
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            // Só o tipo do erro inesperado vai para o log: a mensagem pode trazer caminho ou configuração.
            logger.LogError("Erro inesperado no backup ({Tipo})", ex.GetType().Name);
            execucao.Falhar("Erro inesperado no backup.", relogio.ObterAgora());
        }
    }

    private async Task AvisarFalhaAsync(string motivo, CancellationToken cancellationToken)
    {
        if (await lembretes.ObterEmailAsync(cancellationToken) is not { } email) return;
        try
        {
            await enviador.EnviarAsync(servicoEmail.AbrirConta(email), MensagensDeEmail.MontarFalhaBackup(motivo), cancellationToken);
        }
        catch (FalhaNoEnvioException ex)
        {
            logger.LogWarning("O aviso de falha do backup não saiu: {Motivo}", ex.Message);
        }
    }
}
