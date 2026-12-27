using FluentValidation;
using Hortiva.Application.Adapters;
using Hortiva.Application.Common;
using Hortiva.Application.Dtos;
using Hortiva.Application.Validators;
using Hortiva.Domain.Interfaces;
using Hortiva.Domain.Services;

namespace Hortiva.Application.Services;

public class BackupAppService(
    IBackupRepositorio repositorio, BackupService servicoBackup, IFerramentasDeBackup ferramentas, IUnidadeDeTrabalho unidadeDeTrabalho,
    IValidator<SalvarBackupRequest> validador, OpcoesDoBackup opcoes, TimeProvider relogio) : IBackupAppService
{
    public Task<Resultado<BackupDto>> ObterAsync(CancellationToken cancellationToken = default) =>
        CasoUso.ExecutarAsync(() => MontarAsync(cancellationToken));

    public Task<Resultado<BackupDto>> SalvarAsync(SalvarBackupRequest? requisicao, CancellationToken cancellationToken = default) =>
        CasoUso.ExecutarAsync(async () =>
        {
            var dados = validador.Exigir(requisicao, "Informe os dados do backup.");
            await servicoBackup.ConfigurarBackupAsync(BackupAdapter.ConverterRequisicao(dados, opcoes.EnderecoDeTeste), cancellationToken);
            await unidadeDeTrabalho.SalvarAsync(cancellationToken);
            return await MontarAsync(cancellationToken);
        });

    public Task<Resultado<BackupDto>> TestarAsync(CancellationToken cancellationToken = default) =>
        CasoUso.ExecutarAsync(async () =>
        {
            var destino = servicoBackup.AbrirDestino(await servicoBackup.ObterConfiguracaoAsync(cancellationToken));
            await ferramentas.VerificarAsync(destino, cancellationToken);
            return await MontarAsync(cancellationToken);
        });

    public Task<Resultado<BackupDto>> PedirAsync(CancellationToken cancellationToken = default) =>
        CasoUso.ExecutarAsync(async () =>
        {
            await servicoBackup.PedirExecucaoAsync(cancellationToken);
            await unidadeDeTrabalho.SalvarAsync(cancellationToken);
            return await MontarAsync(cancellationToken);
        });

    private async Task<BackupDto> MontarAsync(CancellationToken cancellationToken)
    {
        var configuracao = await repositorio.ObterConfiguracaoAsync(cancellationToken);
        var execucoes = await repositorio.ListarExecucoesAsync(BackupService.LimiteExecucoes, cancellationToken);
        var ultima = await repositorio.ObterUltimaCopiaAsync(cancellationToken);
        return BackupAdapter.ConverterBackup(
            configuracao, servicoBackup.VerificarSegredo(configuracao?.ChaveCifrada), servicoBackup.VerificarSegredo(configuracao?.SenhaCifrada),
            execucoes, ultima, relogio.ObterAgora());
    }
}
