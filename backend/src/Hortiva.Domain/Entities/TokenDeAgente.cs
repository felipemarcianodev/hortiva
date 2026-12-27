using System.Security.Cryptography;
using System.Text;
using Hortiva.Domain.Enums;
using Hortiva.Domain.Exceptions;

namespace Hortiva.Domain.Entities;

/// <summary>
/// Token de um agente (o Claude) no servidor MCP. O texto do token só existe na criação: o banco guarda o hash SHA-256 e o
/// começo dele, para o dono reconhecer qual é qual (ADR-008).
/// </summary>
public class TokenDeAgente
{
    public const string PrefixoFixo = "hor_mcp_";
    public const int NomeMinimo = 3;
    public const int NomeMaximo = 60;
    public const int ValidadePadraoEmDias = 90;
    public const int ValidadeMaximaEmDias = 365;
    public const int MaximoDeAtivos = 20;

    public Guid Id { get; private set; }
    /// <summary>Quem criou o token: o agente só alcança os projetos dessa pessoa.</summary>
    public Guid DonoId { get; private set; }
    public string Nome { get; private set; } = string.Empty;
    public string Hash { get; private set; } = string.Empty;
    public string Prefixo { get; private set; } = string.Empty;
    public EnumEscopoDoAgente Escopo { get; private set; }
    public DateTime CriadoEm { get; private set; }
    public DateTime ExpiraEm { get; private set; }
    public DateTime? UltimoUsoEm { get; private set; }
    public DateTime? RevogadoEm { get; private set; }

    private TokenDeAgente() { }

    /// <summary>Devolve o registro e o texto do token, que não pode ser lido de novo.</summary>
    public static (TokenDeAgente Token, string Texto) Criar(string? nome, EnumEscopoDoAgente? escopo, int? validadeEmDias, DateTime agoraUtc, Guid donoId)
    {
        var limpo = TextoDoCaderno.LimparObrigatorio(nome, NomeMaximo, "Nome do token");
        if (limpo.Length < NomeMinimo) throw new EntradaInvalidaException($"Nome do token: use pelo menos {NomeMinimo} caracteres.");
        var escolhido = escopo ?? EnumEscopoDoAgente.Leitura;
        if (!Enum.IsDefined(escolhido)) throw new EntradaInvalidaException("Escopo inválido: use leitura ou caderno.");
        var dias = validadeEmDias ?? ValidadePadraoEmDias;
        if (dias is < 1 or > ValidadeMaximaEmDias) throw new EntradaInvalidaException($"A validade do token vai de 1 a {ValidadeMaximaEmDias} dias.");

        var texto = PrefixoFixo + Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)).TrimEnd('=').Replace('+', '-').Replace('/', '_');
        var token = new TokenDeAgente
        {
            Id = Guid.NewGuid(),
            DonoId = donoId,
            Nome = limpo,
            Hash = CalcularHash(texto),
            Prefixo = texto[..(PrefixoFixo.Length + 4)],
            Escopo = escolhido,
            CriadoEm = agoraUtc,
            ExpiraEm = agoraUtc.AddDays(dias),
        };
        return (token, texto);
    }

    public static string CalcularHash(string texto) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(texto)));

    public bool Vale(DateTime agoraUtc) => RevogadoEm is null && agoraUtc < ExpiraEm;

    public void Revogar(DateTime agoraUtc) => RevogadoEm ??= agoraUtc;
}
