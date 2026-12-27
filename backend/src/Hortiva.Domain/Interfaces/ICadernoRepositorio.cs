using Hortiva.Domain.Entities;

namespace Hortiva.Domain.Interfaces;

public interface ICadernoRepositorio
{
    Task<Caderno?> ObterAsync(Guid projetoId, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<Caderno>> ListarAsync(CancellationToken cancellationToken = default);

    /// <summary>Registros do projeto, do mais novo para o mais antigo, inclusive os desfeitos.</summary>
    Task<IReadOnlyList<RegistroDoCaderno>> ListarRegistrosAsync(Guid projetoId, CancellationToken cancellationToken = default);

    Task<RegistroDoCaderno?> ObterRegistroAsync(Guid projetoId, Guid registroId, CancellationToken cancellationToken = default);

    /// <summary>Existe registro do mesmo tipo, mais novo e ainda valendo?</summary>
    Task<bool> VerificarMudancaPosteriorAsync(RegistroDoCaderno registro, CancellationToken cancellationToken = default);

    void Adicionar(Caderno caderno);

    void AdicionarRegistro(RegistroDoCaderno registro);
}
