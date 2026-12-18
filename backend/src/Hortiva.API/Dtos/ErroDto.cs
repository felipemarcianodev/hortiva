namespace Hortiva.API.Dtos;

/// <summary>Formato de erro do contrato: <c>{ codigo, mensagem, versaoAtual? }</c>.</summary>
public sealed record ErroDto(string Codigo, string Mensagem, int? VersaoAtual = null);
