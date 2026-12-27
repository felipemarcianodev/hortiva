using Hortiva.Application.Common;
using Hortiva.Application.Dtos;
using Hortiva.Domain.Entities;
using Hortiva.Domain.Enums;
using Hortiva.Domain.Exceptions;
using Hortiva.Domain.Interfaces;
using Hortiva.Domain.Services;
using Microsoft.Extensions.Logging;

namespace Hortiva.Application.Services;

public class BackupAppService(
    IBackupRepositorio repositorio, ILembreteRepositorio lembretes, ICofreDeSegredos cofre, IFerramentasDeBackup ferramentas, IEnviadorDeEmail enviador, EmailService servicoEmail,
    IUnidadeDeTrabalho unidadeDeTrabalho, OpcoesDoBackup opcoes, TimeProvider relogio, ILogger<BackupAppService> logger) : IBackupAppService
{
    private const int NaLista = 20;

    public async Task<Resultado<BackupDto>> ObterAsync(CancellationToken cancellationToken = default) =>
        Resultado<BackupDto>.Ok(await MontarAsync(cancellationToken));

    public Task<Resultado<BackupDto>> SalvarAsync(SalvarBackupRequest? requisicao, CancellationToken cancellationToken = default) => ResponderAsync(async () =>
    {
        if (requisicao is null) throw new EntradaInvalidaException("Informe os dados do backup.");
        string? chave = Vazio(requisicao.Chave), senha = Vazio(requisicao.Senha);
        ConfiguracaoDeBackup.ValidarSegredos(chave, senha, requisicao.SenhaGuardada);

        var salva = await repositorio.ObterConfiguracaoAsync(cancellationToken);
        var configuracao = salva ?? new ConfiguracaoDeBackup();
        configuracao.Configurar(
            requisicao.Ligado, requisicao.Horario, requisicao.Endereco, requisicao.Bucket, requisicao.ChaveId,
            chave is null ? null : cofre.Cifrar(chave), senha is null ? null : cofre.Cifrar(senha), opcoes.EnderecoDeTeste, Agora());
        if (salva is null) repositorio.AdicionarConfiguracao(configuracao);
        await unidadeDeTrabalho.SalvarAsync(cancellationToken);
    }, cancellationToken);

    public Task<Resultado<BackupDto>> TestarAsync(CancellationToken cancellationToken = default) => ResponderAsync(async () =>
        await ferramentas.VerificarAsync(Abrir(await ExigirConfiguracaoAsync(cancellationToken)), cancellationToken), cancellationToken);

    public Task<Resultado<BackupDto>> PedirAsync(CancellationToken cancellationToken = default) => ResponderAsync(async () =>
    {
        await ExigirConfiguracaoAsync(cancellationToken);
        if ((await repositorio.ListarExecucoesAsync(NaLista, cancellationToken)).Any(e => e.Ativa))
            throw new OperacaoRecusadaException("Já há um backup em andamento.");
        repositorio.AdicionarExecucao(ExecucaoDeBackup.Pedir(EnumOrigemDoBackup.Manual, Agora()));
        await unidadeDeTrabalho.SalvarAsync(cancellationToken);
    }, cancellationToken);

    public async Task MarcarInterrompidasAsync(CancellationToken cancellationToken = default)
    {
        ferramentas.DescartarSobras();
        var paradas = (await repositorio.ListarExecucoesAsync(NaLista, cancellationToken)).Where(e => e.Estado == EnumEstadoDoBackup.EmAndamento).ToList();
        if (paradas.Count == 0) return;
        paradas.ForEach(e => e.Falhar("O Hortiva parou no meio da cópia.", Agora()));
        await unidadeDeTrabalho.SalvarAsync(cancellationToken);
    }

    public async Task<bool> ExecutarPendenteAsync(CancellationToken cancellationToken = default)
    {
        if (await repositorio.ObterConfiguracaoAsync(cancellationToken) is not { } configuracao) return false;
        var execucoes = await repositorio.ListarExecucoesAsync(NaLista, cancellationToken);
        var execucao = execucoes.LastOrDefault(e => e.Estado == EnumEstadoDoBackup.NaFila);
        if (execucao is null)
        {
            if (!configuracao.Ligado || !AgendaDoBackup.Vencido(Agora(), configuracao.Horario, execucoes)) return false;
            repositorio.AdicionarExecucao(execucao = ExecucaoDeBackup.Pedir(EnumOrigemDoBackup.Agendado, Agora()));
        }
        execucao.Comecar();
        await unidadeDeTrabalho.SalvarAsync(cancellationToken);

        try
        {
            var destino = Abrir(configuracao);
            await ferramentas.VerificarAsync(destino, cancellationToken);
            var copia = await ferramentas.CopiarAsync(destino, cancellationToken);
            execucao.Concluir(copia.CopiaId, copia.BytesNovos, copia.BytesTotais, Agora());
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            // Só o tipo do erro inesperado vai para o log: a mensagem pode trazer caminho ou configuração.
            if (ex is not FalhaNoBackupException) logger.LogError("Erro inesperado no backup ({Tipo})", ex.GetType().Name);
            execucao.Falhar(ex is FalhaNoBackupException ? ex.Message : "Erro inesperado no backup.", Agora());
        }
        await unidadeDeTrabalho.SalvarAsync(cancellationToken);
        logger.LogInformation("Backup terminado: {Estado}", execucao.Estado);

        if (execucao.Estado == EnumEstadoDoBackup.Sucesso) return true;
        // Avisa uma vez por horário, quando as tentativas acabam. A falha do pedido manual aparece na hora, na tela.
        if (execucao.Origem == EnumOrigemDoBackup.Agendado
            && AgendaDoBackup.FalhasDoHorario(Agora(), configuracao.Horario, [execucao, .. execucoes.Where(e => e.Id != execucao.Id)]) == AgendaDoBackup.TentativasPorHorario)
            await AvisarFalhaAsync(execucao.Motivo!, cancellationToken);
        return false;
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

    private DestinoDoBackup Abrir(ConfiguracaoDeBackup c) =>
        cofre.Decifrar(c.ChaveCifrada) is { } chave && cofre.Decifrar(c.SenhaCifrada) is { } senha
            ? new DestinoDoBackup(c.Endereco, c.Bucket, c.ChaveId, chave, senha)
            : throw new FalhaNoBackupException("A chave ou a senha salva não pôde ser lida, porque a chave que as protege mudou. Informe as duas de novo.");

    private async Task<ConfiguracaoDeBackup> ExigirConfiguracaoAsync(CancellationToken cancellationToken) =>
        await repositorio.ObterConfiguracaoAsync(cancellationToken) ?? throw new OperacaoRecusadaException("Salve a configuração do backup antes.");

    private async Task<Resultado<BackupDto>> ResponderAsync(Func<Task> acao, CancellationToken cancellationToken)
    {
        try
        {
            await acao();
            return Resultado<BackupDto>.Ok(await MontarAsync(cancellationToken));
        }
        catch (DominioException ex)
        {
            return TradutorDeErros.Traduzir<BackupDto>(ex);
        }
        catch (FalhaNoBackupException ex)
        {
            return Resultado<BackupDto>.Falha(CodigosDeErro.OperacaoRecusada, ex.Message);
        }
    }

    private async Task<BackupDto> MontarAsync(CancellationToken cancellationToken)
    {
        var c = await repositorio.ObterConfiguracaoAsync(cancellationToken);
        var execucoes = await repositorio.ListarExecucoesAsync(NaLista, cancellationToken);
        var ultima = await repositorio.UltimaCopiaEmAsync(cancellationToken);
        return new BackupDto(
            c is not null, c?.Ligado ?? false, c?.Horario ?? ConfiguracaoDeBackup.HorarioPadrao, c?.Endereco, c?.Bucket, c?.ChaveId,
            cofre.Decifrar(c?.ChaveCifrada) is not null, cofre.Decifrar(c?.SenhaCifrada) is not null, ultima,
            c is { Ligado: true } ? AgendaDoBackup.ProximoHorario(Agora(), c.Horario) : null, c is not null && AgendaDoBackup.Atrasado(Agora(), c, ultima),
            execucoes.Any(e => e.Ativa),
            execucoes.Select(e => new ExecucaoDeBackupDto(e.Id, e.Origem, e.Estado, e.CriadaEm, e.TerminadaEm, e.CopiaId, e.BytesNovos, e.BytesTotais, e.Motivo)).ToList());
    }

    private static string? Vazio(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();

    private DateTime Agora() => relogio.GetUtcNow().UtcDateTime;
}
