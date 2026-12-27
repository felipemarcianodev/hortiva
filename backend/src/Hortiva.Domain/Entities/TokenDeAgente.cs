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
        if (ApontarErro(nome, escopo, validadeEmDias) is { } erro) throw new EntradaInvalidaException(erro);
        if (donoId == Guid.Empty) throw new ArgumentException("O token precisa de um dono.", nameof(donoId));

        var texto = PrefixoFixo + Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)).TrimEnd('=').Replace('+', '-').Replace('/', '_');
        var token = new TokenDeAgente
        {
            Id = Guid.NewGuid(),
            DonoId = donoId,
            Nome = nome!.Trim(),
            Hash = CalcularHash(texto),
            Prefixo = texto[..(PrefixoFixo.Length + 4)],
            Escopo = escopo ?? EnumEscopoDoAgente.Leitura,
            CriadoEm = agoraUtc,
            ExpiraEm = agoraUtc.AddDays(validadeEmDias ?? ValidadePadraoEmDias),
        };
        return (token, texto);
    }

    /// <summary>O motivo de o pedido de token não servir, ou nulo. O validador da entrada e a entidade usam a mesma regra.</summary>
    public static string? ApontarErro(string? nome, EnumEscopoDoAgente? escopo, int? validadeEmDias)
    {
        if (TextoDoCaderno.ApontarErro(nome, NomeMaximo, "Nome do token", obrigatorio: true) is { } erro) return erro;
        if (nome!.Trim().Length < NomeMinimo) return $"Nome do token: use pelo menos {NomeMinimo} caracteres.";
        if (escopo is { } escolhido && !Enum.IsDefined(escolhido)) return "Escopo inválido: use leitura ou caderno.";
        return validadeEmDias is < 1 or > ValidadeMaximaEmDias ? $"A validade do token vai de 1 a {ValidadeMaximaEmDias} dias." : null;
    }

    public static string CalcularHash(string texto) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(texto)));

    public bool VerificarValidade(DateTime agoraUtc) => RevogadoEm is null && agoraUtc < ExpiraEm;

    public void Revogar(DateTime agoraUtc) => RevogadoEm ??= agoraUtc;
}
