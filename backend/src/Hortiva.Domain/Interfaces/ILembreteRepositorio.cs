using Hortiva.Domain.Entities;

namespace Hortiva.Domain.Interfaces;

public interface ILembreteRepositorio
{
    /// <summary>Lembretes do projeto, do mais distante para o mais antigo.</summary>
    Task<IReadOnlyList<Lembrete>> ListarAsync(Guid projetoId, CancellationToken cancellationToken = default);

    Task<Lembrete?> ObterAsync(Guid projetoId, Guid id, CancellationToken cancellationToken = default);

    /// <summary>Agendados do próximo passo, para cancelar quando ele muda.</summary>
    Task<IReadOnlyList<Lembrete>> ListarAgendadosDoPassoAsync(Guid projetoId, CancellationToken cancellationToken = default);

    /// <summary>Agendados com a hora vencida, do mais antigo para o mais novo.</summary>
    Task<IReadOnlyList<Lembrete>> ListarVencidosAsync(DateTime agoraUtc, int limite, CancellationToken cancellationToken = default);

    /// <summary>Reservados há mais tempo que o prazo do envio.</summary>
    Task<IReadOnlyList<Lembrete>> ListarInterrompidosAsync(DateTime reservadosAteUtc, CancellationToken cancellationToken = default);

    void Adicionar(Lembrete lembrete);

    Task<ConfiguracaoDeEmail?> ObterEmailAsync(CancellationToken cancellationToken = default);

    void AdicionarEmail(ConfiguracaoDeEmail configuracao);

    void RemoverEmail(ConfiguracaoDeEmail configuracao);
}
