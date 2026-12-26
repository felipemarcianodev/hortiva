namespace Hortiva.Application.Common;

/// <summary><paramref name="EnderecoDeTeste"/>: único endereço aceito além do Backblaze, para os testes usarem um S3 local.</summary>
public sealed record OpcoesDoBackup(string? EnderecoDeTeste);
