using Hortiva.Application.Common;
using Hortiva.Application.Dtos;

namespace Hortiva.Application.Services;

/// <summary>Configurações > E-mail: o servidor que manda os lembretes.</summary>
public interface IEmailAppService
{
    Task<Resultado<ConfiguracaoDeEmailDto>> ObterAsync(CancellationToken cancellationToken = default);

    Task<Resultado<ConfiguracaoDeEmailDto>> SalvarAsync(SalvarEmailRequest? requisicao, CancellationToken cancellationToken = default);

    Task<Resultado<ConfiguracaoDeEmailDto>> ApagarAsync(CancellationToken cancellationToken = default);

    Task<Resultado<EmailDeTesteDto>> TestarAsync(CancellationToken cancellationToken = default);
}
