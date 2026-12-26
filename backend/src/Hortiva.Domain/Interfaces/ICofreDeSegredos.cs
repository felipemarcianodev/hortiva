namespace Hortiva.Domain.Interfaces;

/// <summary>Cifra o que não pode ficar aberto no banco, como a senha do e-mail.</summary>
public interface ICofreDeSegredos
{
    string Cifrar(string texto);

    /// <summary>Nulo quando a chave se perdeu ou o valor foi alterado.</summary>
    string? Decifrar(string? cifrado);
}
