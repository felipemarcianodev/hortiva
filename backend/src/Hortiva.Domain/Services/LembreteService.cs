using Hortiva.Domain.Interfaces;

namespace Hortiva.Domain.Services;

/// <summary>Ações sobre os lembretes. As mudanças ficam pendentes: quem chama grava.</summary>
public class LembreteService(ILembreteRepositorio lembretes)
{
    /// <summary>O lembrete é do passo que valia: mudou ou concluiu, ele não sai mais.</summary>
    public async Task CancelarLembretesPassoAsync(Guid projetoId, CancellationToken cancellationToken = default)
    {
        foreach (var lembrete in await lembretes.ListarAgendadosPassoAsync(projetoId, cancellationToken)) lembrete.Cancelar();
    }
}
