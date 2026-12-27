using Hortiva.Domain.Entities;
using Hortiva.Domain.Enums;
using Hortiva.Domain.Exceptions;
using Hortiva.Domain.Interfaces;

namespace Hortiva.Domain.Services;

/// <summary>Dados do backup. Chave e senha nulas mantêm as salvas.</summary>
public sealed record BackupInformado(
    bool Ligado, string? Horario, string? Endereco, string? Bucket, string? ChaveId, string? Chave, string? Senha, bool SenhaGuardada, string? EnderecoDeTeste)
{
    // O ToString do record mostraria os segredos num log.
    public override string ToString() => nameof(BackupInformado);
}

/// <summary>Ações sobre a configuração e as execuções do backup. As mudanças ficam pendentes: quem chama grava.</summary>
public class BackupService(IBackupRepositorio repositorio, ICofreDeSegredos cofre, TimeProvider relogio)
{
    /// <summary>Execuções lidas de cada vez: bastam para a tela e para as tentativas do horário.</summary>
    public const int LimiteExecucoes = 20;

    public async Task ConfigurarBackupAsync(BackupInformado backup, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(backup);
        if (ConfiguracaoDeBackup.ApontarErroSegredos(backup.Chave, backup.Senha, backup.SenhaGuardada) is { } erro) throw new EntradaInvalidaException(erro);

        var salva = await repositorio.ObterConfiguracaoAsync(cancellationToken);
        var configuracao = salva ?? new ConfiguracaoDeBackup();
        configuracao.Configurar(
            backup.Ligado, backup.Horario, backup.Endereco, backup.Bucket, backup.ChaveId,
            backup.Chave is null ? null : cofre.Cifrar(backup.Chave), backup.Senha is null ? null : cofre.Cifrar(backup.Senha),
            backup.EnderecoDeTeste, relogio.ObterAgora());
        if (salva is null) repositorio.AdicionarConfiguracao(configuracao);
    }

    public async Task PedirExecucaoAsync(CancellationToken cancellationToken = default)
    {
        await ObterConfiguracaoAsync(cancellationToken);
        if ((await repositorio.ListarExecucoesAsync(LimiteExecucoes, cancellationToken)).Any(e => e.Ativa))
            throw new OperacaoRecusadaException("Já há um backup em andamento.");
        repositorio.AdicionarExecucao(ExecucaoDeBackup.Pedir(EnumOrigemDoBackup.Manual, relogio.ObterAgora()));
    }

    /// <summary>Marca como falha o que ficou pela metade. Falso quando não havia nada parado.</summary>
    public async Task<bool> MarcarInterrompidasAsync(CancellationToken cancellationToken = default)
    {
        var paradas = (await repositorio.ListarExecucoesAsync(LimiteExecucoes, cancellationToken)).Where(e => e.Estado == EnumEstadoDoBackup.EmAndamento).ToList();
        paradas.ForEach(e => e.Falhar("O Hortiva parou no meio da cópia.", relogio.ObterAgora()));
        return paradas.Count > 0;
    }

    /// <summary>Começa a cópia pedida pela tela ou, se o horário venceu, a agendada. Nulo quando não há o que fazer.</summary>
    public async Task<ExecucaoDeBackup?> IniciarPendenteAsync(ConfiguracaoDeBackup configuracao, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(configuracao);
        var execucoes = await repositorio.ListarExecucoesAsync(LimiteExecucoes, cancellationToken);
        var execucao = execucoes.LastOrDefault(e => e.Estado == EnumEstadoDoBackup.NaFila);
        if (execucao is null)
        {
            if (!configuracao.Ligado || !AgendaDoBackup.VerificarVencimento(relogio.ObterAgora(), configuracao.Horario, execucoes)) return null;
            execucao = ExecucaoDeBackup.Pedir(EnumOrigemDoBackup.Agendado, relogio.ObterAgora());
            repositorio.AdicionarExecucao(execucao);
        }
        execucao.Comecar();
        return execucao;
    }

    /// <summary>Avisa uma vez por horário, quando as tentativas acabam. A falha do pedido manual aparece na hora, na tela.</summary>
    public async Task<bool> VerificarAvisoAsync(ConfiguracaoDeBackup configuracao, ExecucaoDeBackup execucao, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(configuracao);
        ArgumentNullException.ThrowIfNull(execucao);
        if (execucao.Estado != EnumEstadoDoBackup.Falha || execucao.Origem != EnumOrigemDoBackup.Agendado) return false;
        var outras = (await repositorio.ListarExecucoesAsync(LimiteExecucoes, cancellationToken)).Where(e => e.Id != execucao.Id);
        return AgendaDoBackup.ContarFalhas(relogio.ObterAgora(), configuracao.Horario, [execucao, .. outras]) == AgendaDoBackup.TentativasPorHorario;
    }

    /// <summary>Decifra a chave e a senha só na hora de usar.</summary>
    public DestinoDoBackup AbrirDestino(ConfiguracaoDeBackup c)
    {
        ArgumentNullException.ThrowIfNull(c);
        return cofre.Decifrar(c.ChaveCifrada) is { } chave && cofre.Decifrar(c.SenhaCifrada) is { } senha
            ? new DestinoDoBackup(c.Endereco, c.Bucket, c.ChaveId, chave, senha)
            : throw new FalhaNoBackupException("A chave ou a senha salva não pôde ser lida, porque a chave que as protege mudou. Informe as duas de novo.");
    }

    public async Task<ConfiguracaoDeBackup> ObterConfiguracaoAsync(CancellationToken cancellationToken = default) =>
        await repositorio.ObterConfiguracaoAsync(cancellationToken) ?? throw new OperacaoRecusadaException("Salve a configuração do backup antes.");

    /// <summary>O segredo está salvo e ainda pode ser lido?</summary>
    public bool VerificarSegredo(string? cifrado) => cofre.Decifrar(cifrado) is not null;
}
