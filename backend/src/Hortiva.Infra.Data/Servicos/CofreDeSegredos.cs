using System.Security.Cryptography;
using Hortiva.Domain.Interfaces;
using Microsoft.AspNetCore.DataProtection;

namespace Hortiva.Infra.Data.Servicos;

/// <summary>Cifra com o Data Protection do ASP.NET Core. As chaves ficam numa pasta fora do banco (Segredos:PastaDasChaves).</summary>
public class CofreDeSegredos(IDataProtectionProvider provedor) : ICofreDeSegredos
{
    private readonly IDataProtector _protetor = provedor.CreateProtector("Hortiva.Segredos.v1");

    public string Cifrar(string texto) => _protetor.Protect(texto);

    public string? Decifrar(string? cifrado)
    {
        if (string.IsNullOrEmpty(cifrado)) return null;
        try
        {
            return _protetor.Unprotect(cifrado);
        }
        catch (CryptographicException)
        {
            return null;
        }
    }
}
