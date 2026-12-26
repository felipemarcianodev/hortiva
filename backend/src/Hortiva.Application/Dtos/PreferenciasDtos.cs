using Hortiva.Domain.Enums;

namespace Hortiva.Application.Dtos;

public record PreferenciasDto(EnumPaleta Paleta);

public record SalvarPreferenciasRequest(EnumPaleta? Paleta);
