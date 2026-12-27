using Hortiva.Domain.Entities;
using Hortiva.Domain.Enums;
using Hortiva.Domain.Exceptions;
using Hortiva.Domain.Interfaces;

namespace Hortiva.Domain.Services;

/// <summary>Pedido de lembrete, com a hora de Brasília. Do próximo passo, o texto vem dele.</summary>
public sealed record LembreteInformado(string? Texto, bool DoPasso, DateTime Quando);

/// <summary>Ações sobre os lembretes. As mudanças ficam pendentes: quem chama grava.</summary>
public class LembreteService(ILembreteRepositorio lembretes, TimeProvider relogio)
{
    public async Task AgendarLembreteAsync(Caderno caderno, LembreteInformado informado, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(caderno);
        ArgumentNullException.ThrowIfNull(informado);
        var passo = caderno.ProximoPasso;
        if (informado.DoPasso && passo is null) throw new EntradaInvalidaException("Este projeto não tem próximo passo para lembrar.");
        await ConferirLimiteAsync(caderno.ProjetoId, cancellationToken);

        var texto = informado.DoPasso ? passo!.Texto : informado.Texto;
        lembretes.Adicionar(Lembrete.Criar(caderno.ProjetoId, texto, informado.DoPasso, HoraDeBrasilia.ConverterLocal(informado.Quando), relogio.ObterAgora()));
    }

    public async Task CancelarLembreteAsync(Guid projetoId, Guid id, CancellationToken cancellationToken = default) =>
        (await ObterLembreteAsync(projetoId, id, cancellationToken)).Cancelar();

    public async Task ReagendarLembreteAsync(Guid projetoId, Guid id, CancellationToken cancellationToken = default) =>
        (await ObterLembreteAsync(projetoId, id, cancellationToken)).Reagendar(relogio.ObterAgora());

    /// <summary>O lembrete é do passo que valia: mudou ou concluiu, ele não sai mais.</summary>
    public async Task CancelarLembretesPassoAsync(Guid projetoId, CancellationToken cancellationToken = default)
    {
        foreach (var lembrete in await lembretes.ListarAgendadosPassoAsync(projetoId, cancellationToken)) lembrete.Cancelar();
    }

    private async Task ConferirLimiteAsync(Guid projetoId, CancellationToken cancellationToken)
    {
        var agendados = (await lembretes.ListarAsync(projetoId, cancellationToken)).Count(l => l.Estado == EnumEstadoDoLembrete.Agendado);
        if (agendados >= Lembrete.MaximoAgendadosPorProjeto)
            throw new OperacaoRecusadaException($"Este projeto já tem {Lembrete.MaximoAgendadosPorProjeto} lembretes agendados. Cancele algum antes.");
    }

    private async Task<Lembrete> ObterLembreteAsync(Guid projetoId, Guid id, CancellationToken cancellationToken) =>
        await lembretes.ObterAsync(projetoId, id, cancellationToken) ?? throw new RecursoNaoEncontradoException("Lembrete não encontrado.");
}
