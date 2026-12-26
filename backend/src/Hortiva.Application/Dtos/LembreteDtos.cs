using Hortiva.Domain.Enums;

namespace Hortiva.Application.Dtos;

/// <param name="Quando">Data e hora marcadas, em UTC.</param>
public sealed record LembreteDto(
    Guid Id, string Texto, bool DoPasso, DateTime Quando, EnumEstadoDoLembrete Estado, int Tentativas, DateTime? ProximaTentativaEm, DateTime? EnviadoEm, string? Erro);

/// <param name="EmailConfigurado">Sem o e-mail cadastrado, os lembretes ficam na fila.</param>
public sealed record LembretesDto(bool EmailConfigurado, IReadOnlyList<LembreteDto> Lembretes);

/// <param name="DoPasso">Verdadeiro para lembrar do próximo passo; o texto vem dele.</param>
/// <param name="Quando">Data e hora de Brasília, sem fuso ("2027-01-10T08:00").</param>
public sealed record CriarLembreteRequest(string? Texto, bool DoPasso, string? Quando);

public sealed record ConfiguracaoDeEmailDto(
    bool Configurado, string? Servidor, int? Porta, bool ConexaoSegura, string? Usuario, bool TemSenha,
    string? Remetente, string? NomeDoRemetente, string? Destinatario, DateTime? AtualizadoEm);

/// <param name="Senha">Vazia mantém a salva.</param>
public sealed record SalvarEmailRequest(
    string? Servidor, int? Porta, bool ConexaoSegura, string? Usuario, string? Senha, string? Remetente, string? NomeDoRemetente, string? Destinatario)
{
    // O ToString do record mostraria a senha num log.
    public override string ToString() => nameof(SalvarEmailRequest);
}

public sealed record EmailDeTesteDto(string EnviadoPara);
