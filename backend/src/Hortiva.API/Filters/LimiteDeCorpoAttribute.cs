using Hortiva.API.Dtos;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace Hortiva.API.Filters;

/// <summary>
/// Recusa com 413 o corpo acima do limite (5 MB). O Kestrel aplica o mesmo limite à leitura do corpo
/// (veja Program.cs); este filtro devolve o erro no formato do contrato já pelo Content-Length.
/// </summary>
[AttributeUsage(AttributeTargets.Class | AttributeTargets.Method)]
public sealed class LimiteDeCorpoAttribute : Attribute, IResourceFilter
{
    public const long TamanhoMaximoEmBytes = 5 * 1024 * 1024;

    public void OnResourceExecuting(ResourceExecutingContext context)
    {
        if (context.HttpContext.Request.ContentLength > TamanhoMaximoEmBytes)
        {
            context.Result = new ObjectResult(new ErroDto("corpo-muito-grande", "O corpo da requisição excede o limite de 5 MB."))
            {
                StatusCode = StatusCodes.Status413PayloadTooLarge,
            };
        }
    }

    public void OnResourceExecuted(ResourceExecutedContext context) { }
}
