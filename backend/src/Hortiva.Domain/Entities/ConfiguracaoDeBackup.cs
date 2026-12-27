using System.Globalization;
using System.Text.RegularExpressions;
using Hortiva.Domain.Exceptions;

namespace Hortiva.Domain.Entities;

/// <summary>
/// Destino e horário do backup no Backblaze B2 (linha única), no molde do meus-cursos (ADR-010). A chave e a senha só existem
/// cifradas e nunca voltam pela API.
/// </summary>
public partial class ConfiguracaoDeBackup
{
    public const int IdUnico = 1;
    public const string HorarioPadrao = "20:00";
    public const int SenhaMinima = 32;
    public const int SegredoMaximo = 256;

    public int Id { get; private set; } = IdUnico;
    public bool Ligado { get; private set; }

    /// <summary>Hora de Brasília, como "20:00".</summary>
    public string Horario { get; private set; } = HorarioPadrao;

    public string Endereco { get; private set; } = string.Empty;
    public string Bucket { get; private set; } = string.Empty;
    public string ChaveId { get; private set; } = string.Empty;
    public string ChaveCifrada { get; private set; } = string.Empty;
    public string SenhaCifrada { get; private set; } = string.Empty;
    public DateTime CriadoEm { get; private set; }
    public DateTime AtualizadoEm { get; private set; }

    /// <summary>
    /// Troca os dados. Segredo cifrado nulo mantém o salvo; a chave só vale para o destino em que foi digitada. O
    /// <paramref name="enderecoDeTeste"/> vem da configuração da API, nunca da tela: libera um S3 local nos testes.
    /// </summary>
    public void Configurar(
        bool ligado, string? horario, string? endereco, string? bucket, string? chaveId, string? chaveCifrada, string? senhaCifrada,
        string? enderecoDeTeste, DateTime agoraUtc)
    {
        if (!TimeOnly.TryParseExact(horario, "HH:mm", CultureInfo.InvariantCulture, DateTimeStyles.None, out _))
            throw new EntradaInvalidaException("Informe o horário do backup.");
        var destino = (endereco ?? "").Trim().TrimEnd('/');
        // O site do Backblaze mostra o endereço sem o https.
        if (destino.Length > 0 && !destino.Contains("://")) destino = "https://" + destino;
        if (!EnderecoDoB2.IsMatch(destino) && (string.IsNullOrEmpty(enderecoDeTeste) || destino != enderecoDeTeste))
            throw new EntradaInvalidaException("O endereço deve ser o S3 do Backblaze, como s3.us-west-004.backblazeb2.com.");
        var balde = (bucket ?? "").Trim();
        if (!NomeDoBucket.IsMatch(balde)) throw new EntradaInvalidaException("O bucket tem de 6 a 63 letras, números ou hifens.");
        var chave = (chaveId ?? "").Trim();
        if (!IdDaChave.IsMatch(chave)) throw new EntradaInvalidaException("Informe o ID da chave, só com letras e números.");

        if (chaveCifrada is null)
        {
            if (ChaveCifrada.Length == 0) throw new EntradaInvalidaException("Informe a chave de aplicação.");
            if (destino != Endereco || balde != Bucket || chave != ChaveId)
                throw new EntradaInvalidaException("Você trocou o endereço, o bucket ou o ID da chave: informe a chave de novo.");
        }
        if (senhaCifrada is null && SenhaCifrada.Length == 0) throw new EntradaInvalidaException("Informe a senha das cópias.");

        Ligado = ligado;
        Horario = horario!;
        Endereco = destino;
        Bucket = balde;
        ChaveId = chave;
        ChaveCifrada = chaveCifrada ?? ChaveCifrada;
        SenhaCifrada = senhaCifrada ?? SenhaCifrada;
        if (CriadoEm == default) CriadoEm = agoraUtc;
        AtualizadoEm = agoraUtc;
    }

    /// <summary>O motivo de um segredo não servir, conferido antes de cifrar, ou nulo. Ele vai para as ferramentas por variável de ambiente.</summary>
    public static string? ApontarErroSegredos(string? chave, string? senha, bool senhaGuardada)
    {
        if (chave is not null && (chave.Length > SegredoMaximo || !VerificarLimpeza(chave)))
            return "A chave de aplicação tem espaço ou é longa demais. Copie de novo.";
        if (senha is null) return null;
        if (senha.Length is < SenhaMinima or > SegredoMaximo || !VerificarLimpeza(senha))
            return $"A senha das cópias deve ter de {SenhaMinima} a {SegredoMaximo} caracteres, sem espaço.";
        return senhaGuardada ? null : "Confirme que guardou a senha das cópias fora deste computador. Sem ela, o backup não abre.";
    }

    private static bool VerificarLimpeza(string s) => s.All(c => !char.IsWhiteSpace(c) && !char.IsControl(c));

    [GeneratedRegex(@"^https://s3\.[a-z0-9-]{2,32}\.backblazeb2\.com\z")]
    private static partial Regex EnderecoDoB2 { get; }

    [GeneratedRegex(@"^[A-Za-z0-9][A-Za-z0-9-]{4,61}[A-Za-z0-9]\z")]
    private static partial Regex NomeDoBucket { get; }

    [GeneratedRegex(@"^[A-Za-z0-9]{3,128}\z")]
    private static partial Regex IdDaChave { get; }
}
