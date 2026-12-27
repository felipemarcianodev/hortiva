using Hortiva.Application.Dtos;
using Hortiva.Domain.Entities;
using Hortiva.Domain.Services;

namespace Hortiva.Application.Adapters;

internal static class CadernoAdapter
{
    public static CadernoDto ConverterCaderno(Projeto projeto, Caderno caderno, IReadOnlyList<RegistroDoCaderno> registros) =>
        new(projeto.Id, projeto.Nome, caderno.Situacao, ConverterPasso(caderno.ProximoPasso), registros.Select(ConverterRegistro).ToList());

    public static ProximoPassoDto? ConverterPasso(ProximoPasso? passo) => passo is null ? null : new(passo.Texto, passo.Data);

    /// <summary>A requisição já passou pelo validador.</summary>
    public static RegistroInformado ConverterRequisicao(AcrescentarRegistroRequest requisicao) =>
        new(requisicao.Tipo!.Value, requisicao.Texto, requisicao.Motivo, requisicao.Url);

    private static RegistroDto ConverterRegistro(RegistroDoCaderno r) => new(
        r.Id, r.Tipo, r.Texto, r.Motivo, r.Url, r.SituacaoAnterior, r.SituacaoNova,
        r.PassoAnterior is null ? null : new ProximoPassoDto(r.PassoAnterior, r.DataAnterior),
        r.PassoNovo is null ? null : new ProximoPassoDto(r.PassoNovo, r.DataNova),
        r.Origem, r.OrigemNome, r.CriadoEm, r.DesfeitoEm);
}
