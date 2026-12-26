namespace Hortiva.Domain.Interfaces;

/// <summary>Destino com os segredos já decifrados: existe só durante a operação.</summary>
public sealed record DestinoDoBackup(string Endereco, string Bucket, string ChaveId, string Chave, string Senha)
{
    // O ToString do record mostraria os segredos num log.
    public override string ToString() => $"{Endereco}/{Bucket}";
}

public sealed record ResumoDaCopia(string CopiaId, long BytesNovos, long BytesTotais);

/// <summary>As operações lançam <see cref="Exceptions.FalhaNoBackupException"/> com o motivo em português.</summary>
public interface IFerramentasDeBackup
{
    /// <summary>Apaga os arquivos abertos que uma cópia interrompida deixou.</summary>
    void DescartarSobras();

    /// <summary>Confere as permissões da chave e abre o repositório das cópias, criando-o na primeira vez.</summary>
    Task VerificarAsync(DestinoDoBackup destino, CancellationToken cancellationToken = default);

    /// <summary>Copia o banco dos projetos, o do login e as chaves de cifra, tudo cifrado antes de sair.</summary>
    Task<ResumoDaCopia> CopiarAsync(DestinoDoBackup destino, CancellationToken cancellationToken = default);
}
