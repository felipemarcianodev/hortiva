using System.Globalization;
using Hortiva.Application.Common;
using Hortiva.Application.Dtos;
using Hortiva.Domain.Entities;
using Hortiva.Domain.Enums;
using Hortiva.Domain.Exceptions;
using Hortiva.Domain.Interfaces;
using Hortiva.Domain.Services;
using Microsoft.Extensions.Logging;

namespace Hortiva.Application.Services;

public class LembreteAppService(
    IProjetoRepositorio projetos, ICadernoRepositorio cadernos, ILembreteRepositorio lembretes, ICofreDeSegredos cofre,
    IEnviadorDeEmail enviador, IUnidadeDeTrabalho unidadeDeTrabalho, TimeProvider relogio, ILogger<LembreteAppService> logger) : ILembreteAppService
{
    private const int PorCiclo = 20;

    public Task<Resultado<LembretesDto>> ListarAsync(Guid projetoId, CancellationToken cancellationToken = default) =>
        ExecutarAsync(projetoId, null, cancellationToken);

    public Task<Resultado<LembretesDto>> CriarAsync(Guid projetoId, CriarLembreteRequest? requisicao, CancellationToken cancellationToken = default) =>
        ExecutarAsync(projetoId, async caderno =>
        {
            if (!DateTime.TryParseExact(requisicao?.Quando, ["yyyy-MM-dd'T'HH:mm", "yyyy-MM-dd'T'HH:mm:ss"], CultureInfo.InvariantCulture, DateTimeStyles.None, out var local))
                throw new EntradaInvalidaException("Informe a data e a hora do lembrete.");
            var passo = caderno.ProximoPasso;
            if (requisicao!.DoPasso && passo is null) throw new EntradaInvalidaException("Este projeto não tem próximo passo para lembrar.");
            var agendados = (await lembretes.ListarAsync(projetoId, cancellationToken)).Count(l => l.Estado == EnumEstadoDoLembrete.Agendado);
            if (agendados >= Lembrete.MaximoAgendadosPorProjeto)
                throw new OperacaoRecusadaException($"Este projeto já tem {Lembrete.MaximoAgendadosPorProjeto} lembretes agendados. Cancele algum antes.");
            lembretes.Adicionar(Lembrete.Criar(projetoId, requisicao.DoPasso ? passo!.Texto : requisicao.Texto, requisicao.DoPasso, HoraDeBrasilia.ParaUtc(local), Agora()));
        }, cancellationToken);

    public Task<Resultado<LembretesDto>> CancelarAsync(Guid projetoId, Guid id, CancellationToken cancellationToken = default) =>
        ExecutarAsync(projetoId, async _ => (await AcharAsync(projetoId, id, cancellationToken)).Cancelar(), cancellationToken);

    public Task<Resultado<LembretesDto>> TentarDeNovoAsync(Guid projetoId, Guid id, CancellationToken cancellationToken = default) =>
        ExecutarAsync(projetoId, async _ => (await AcharAsync(projetoId, id, cancellationToken)).TentarDeNovo(Agora()), cancellationToken);

    public async Task<int> EnviarVencidosAsync(CancellationToken cancellationToken = default)
    {
        foreach (var parado in await lembretes.ListarInterrompidosAsync(Agora() - Lembrete.PrazoDoEnvio, cancellationToken))
        {
            parado.MarcarInterrompido();
            await unidadeDeTrabalho.SalvarAsync(cancellationToken);
            logger.LogWarning("O envio do lembrete {LembreteId} foi interrompido", parado.Id);
        }

        // Sem e-mail cadastrado, nada é reservado: os lembretes esperam na fila sem gastar tentativa.
        if (await lembretes.ObterEmailAsync(cancellationToken) is not { } configuracao) return 0;

        var enviados = 0;
        foreach (var lembrete in await lembretes.ListarVencidosAsync(Agora(), PorCiclo, cancellationToken))
        {
            // A reserva é gravada antes do envio. Se outra gravação mudou o lembrete (cancelado, por exemplo), ele fica de fora.
            try
            {
                lembrete.Reservar(Agora());
                await unidadeDeTrabalho.SalvarAsync(cancellationToken);
            }
            catch (DominioException)
            {
                // A gravação recusada solta os outros lembretes do contexto: o próximo ciclo os lê de novo.
                break;
            }

            try
            {
                var projeto = await projetos.ObterAsync(lembrete.ProjetoId, cancellationToken);
                var caderno = await cadernos.ObterAsync(lembrete.ProjetoId, cancellationToken);
                await enviador.EnviarAsync(
                    ContaDoEmail.Abrir(configuracao, cofre), MensagensDeEmail.DoLembrete(lembrete, projeto?.Nome ?? "", caderno?.ProximoPasso, Agora()), cancellationToken);
                lembrete.MarcarEnviado(Agora());
                enviados++;
            }
            catch (FalhaNoEnvioException ex)
            {
                lembrete.MarcarFalha(ex.Message, Agora());
                logger.LogWarning("O lembrete {LembreteId} não saiu na tentativa {Tentativa}: {Motivo}", lembrete.Id, lembrete.Tentativas, ex.Message);
            }
            await unidadeDeTrabalho.SalvarAsync(cancellationToken);
        }
        return enviados;
    }

    private async Task<Lembrete> AcharAsync(Guid projetoId, Guid id, CancellationToken cancellationToken) =>
        await lembretes.ObterAsync(projetoId, id, cancellationToken) ?? throw new RecursoNaoEncontradoException("Lembrete não encontrado.");

    private async Task<Resultado<LembretesDto>> ExecutarAsync(Guid projetoId, Func<Caderno, Task>? mudanca, CancellationToken cancellationToken)
    {
        if (await cadernos.ObterAsync(projetoId, cancellationToken) is not { } caderno)
            return Resultado<LembretesDto>.Falha(CodigosDeErro.NaoEncontrado, "Projeto não encontrado.");
        try
        {
            if (mudanca is not null)
            {
                await mudanca(caderno);
                await unidadeDeTrabalho.SalvarAsync(cancellationToken);
            }
        }
        catch (DominioException ex)
        {
            return TradutorDeErros.Traduzir<LembretesDto>(ex);
        }

        var configurado = await lembretes.ObterEmailAsync(cancellationToken) is not null;
        return Resultado<LembretesDto>.Ok(new LembretesDto(configurado, (await lembretes.ListarAsync(projetoId, cancellationToken)).Select(Mapear).ToList()));
    }

    private DateTime Agora() => relogio.GetUtcNow().UtcDateTime;

    private static LembreteDto Mapear(Lembrete l) => new(
        l.Id, l.Texto, l.DoPasso, l.Quando, l.Estado, l.Tentativas,
        l.Estado == EnumEstadoDoLembrete.Agendado && l.Tentativas > 0 ? l.ProximaTentativaEm : null, l.EnviadoEm, l.Erro);
}
