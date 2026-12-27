namespace Hortiva.Application.Services;

/// <summary>Rotina interna: manda os lembretes vencidos de todos os usuários.</summary>
public interface IEnvioLembretesAppService
{
    /// <summary>Um ciclo de envio. Devolve quantos e-mails saíram.</summary>
    Task<int> EnviarVencidosAsync(CancellationToken cancellationToken = default);
}
