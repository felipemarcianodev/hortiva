using Hortiva.Domain.Entities;
using Hortiva.Domain.Enums;

namespace Hortiva.Domain.Services;

/// <summary>O que a pessoa ou o agente quer acrescentar ao caderno. Cada tipo usa só os campos dele.</summary>
public sealed record RegistroInformado(EnumTipoRegistro Tipo, string? Texto, string? Motivo, string? Url);

/// <summary>Strategy de criação: cada tipo de registro que pode ser acrescentado tem a sua.</summary>
public interface ICriadorRegistro
{
    EnumTipoRegistro Tipo { get; }

    RegistroDoCaderno CriarRegistro(Guid projetoId, RegistroInformado informado, OrigemDoRegistro origem, DateTime agoraUtc);
}

public sealed class CriadorAnotacao : ICriadorRegistro
{
    public EnumTipoRegistro Tipo => EnumTipoRegistro.Anotacao;

    public RegistroDoCaderno CriarRegistro(Guid projetoId, RegistroInformado informado, OrigemDoRegistro origem, DateTime agoraUtc) =>
        RegistroDoCaderno.CriarAnotacao(projetoId, informado.Texto, origem, agoraUtc);
}

public sealed class CriadorDecisao : ICriadorRegistro
{
    public EnumTipoRegistro Tipo => EnumTipoRegistro.Decisao;

    public RegistroDoCaderno CriarRegistro(Guid projetoId, RegistroInformado informado, OrigemDoRegistro origem, DateTime agoraUtc) =>
        RegistroDoCaderno.CriarDecisao(projetoId, informado.Texto, informado.Motivo, origem, agoraUtc);
}

public sealed class CriadorLink : ICriadorRegistro
{
    public EnumTipoRegistro Tipo => EnumTipoRegistro.Link;

    public RegistroDoCaderno CriarRegistro(Guid projetoId, RegistroInformado informado, OrigemDoRegistro origem, DateTime agoraUtc) =>
        RegistroDoCaderno.CriarLink(projetoId, informado.Url, informado.Texto, origem, agoraUtc);
}
