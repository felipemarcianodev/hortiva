using Hortiva.Application.Common;
using Hortiva.Domain.Entities;
using Hortiva.Domain.Exceptions;
using Hortiva.Domain.Interfaces;
using Hortiva.Domain.Services;
using Microsoft.Extensions.Logging;

namespace Hortiva.Application.Services;

public class EnvioLembretesAppService(
    IProjetoRepositorio projetos, ICadernoRepositorio cadernos, ILembreteRepositorio lembretes, EmailService servicoEmail, IEnviadorDeEmail enviador,
    IUnidadeDeTrabalho unidadeDeTrabalho, TimeProvider relogio, ILogger<EnvioLembretesAppService> logger) : IEnvioLembretesAppService
{
    private const int LimitePorCiclo = 20;

    public async Task<int> EnviarVencidosAsync(CancellationToken cancellationToken = default)
    {
        await MarcarInterrompidosAsync(cancellationToken);
        // Sem e-mail cadastrado, nada é reservado: os lembretes esperam na fila sem gastar tentativa.
        if (await lembretes.ObterEmailAsync(cancellationToken) is not { } configuracao) return 0;

        var enviados = 0;
        foreach (var lembrete in await lembretes.ListarVencidosAsync(relogio.ObterAgora(), LimitePorCiclo, cancellationToken))
        {
            // A gravação recusada solta os outros lembretes do contexto: o próximo ciclo os lê de novo.
            if (!await ReservarAsync(lembrete, cancellationToken)) break;
            if (await EnviarAsync(lembrete, configuracao, cancellationToken)) enviados++;
            await unidadeDeTrabalho.SalvarAsync(cancellationToken);
        }
        return enviados;
    }

    private async Task MarcarInterrompidosAsync(CancellationToken cancellationToken)
    {
        foreach (var parado in await lembretes.ListarInterrompidosAsync(relogio.ObterAgora() - Lembrete.PrazoDoEnvio, cancellationToken))
        {
            parado.MarcarInterrompido();
            await unidadeDeTrabalho.SalvarAsync(cancellationToken);
            logger.LogWarning("O envio do lembrete {LembreteId} foi interrompido", parado.Id);
        }
    }

    /// <summary>Grava a reserva antes do envio. Falso se outra gravação mudou o lembrete (cancelado, por exemplo).</summary>
    private async Task<bool> ReservarAsync(Lembrete lembrete, CancellationToken cancellationToken)
    {
        try
        {
            lembrete.Reservar(relogio.ObterAgora());
            await unidadeDeTrabalho.SalvarAsync(cancellationToken);
            return true;
        }
        catch (DominioException)
        {
            return false;
        }
    }

    /// <summary>Manda o e-mail e marca o resultado no lembrete, sem gravar.</summary>
    private async Task<bool> EnviarAsync(Lembrete lembrete, ConfiguracaoDeEmail configuracao, CancellationToken cancellationToken)
    {
        try
        {
            var projeto = await projetos.ObterAsync(lembrete.ProjetoId, cancellationToken);
            var caderno = await cadernos.ObterAsync(lembrete.ProjetoId, cancellationToken);
            var mensagem = MensagensDeEmail.MontarLembrete(lembrete, projeto?.Nome ?? "", caderno?.ProximoPasso, relogio.ObterAgora());
            await enviador.EnviarAsync(servicoEmail.AbrirConta(configuracao), mensagem, cancellationToken);
            lembrete.MarcarEnviado(relogio.ObterAgora());
            return true;
        }
        catch (FalhaNoEnvioException ex)
        {
            lembrete.MarcarFalha(ex.Message, relogio.ObterAgora());
            logger.LogWarning("O lembrete {LembreteId} não saiu na tentativa {Tentativa}: {Motivo}", lembrete.Id, lembrete.Tentativas, ex.Message);
            return false;
        }
    }
}
