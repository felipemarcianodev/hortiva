using Hortiva.Application.Dtos;
using Hortiva.Domain.Entities;

namespace Hortiva.Application.Adapters;

internal static class CadernoAdapter
{
    public static ProximoPassoDto? ConverterPasso(ProximoPasso? passo) => passo is null ? null : new(passo.Texto, passo.Data);
}
