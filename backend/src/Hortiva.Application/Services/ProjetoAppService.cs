using System.Text.Json;
using Hortiva.Application.Adapters;
using Hortiva.Application.Common;
using Hortiva.Application.Dtos;
using Hortiva.Domain.Entities;
using Hortiva.Domain.Enums;
using Hortiva.Domain.Exceptions;
using Hortiva.Domain.Interfaces;
using Hortiva.Domain.Services;

namespace Hortiva.Application.Services;

/// <summary>Orquestra os casos de uso de projeto: valida a entrada, chama o domínio e os repositórios e monta o DTO.</summary>
public class ProjetoAppService(
    IProjetoRepositorio projetos,
    IProjetoVersaoRepositorio versoes,
    ICadernoRepositorio cadernos,
    IUnidadeDeTrabalho unidadeDeTrabalho,
    ProjetoVersionamentoService versionamento,
    ProjetoImportacaoService importacao,
    PrecoService servicoPrecos,
    IUsuarioAtual usuario,
    TimeProvider relogio) : IProjetoAppService
{
    public async Task<Resultado<IReadOnlyList<ProjetoResumoDto>>> ListarAsync(CancellationToken cancellationToken = default)
    {
        var lista = await projetos.ListarAsync(cancellationToken);
        var porProjeto = (await cadernos.ListarAsync(cancellationToken)).ToDictionary(c => c.ProjetoId);
        IReadOnlyList<ProjetoResumoDto> dtos = lista.Select(p =>
        {
            var caderno = porProjeto.GetValueOrDefault(p.Id);
            return new ProjetoResumoDto(p.Id, p.Nome, p.Versao, p.AtualizadoEm,
                caderno?.Situacao ?? EnumSituacaoProjeto.Ativo, ProximoPassoDto.De(caderno?.ProximoPasso));
        }).ToList();
        return Resultado<IReadOnlyList<ProjetoResumoDto>>.Ok(dtos);
    }

    public async Task<Resultado<ProjetoDto>> CriarAsync(CriarProjetoRequest? requisicao, CancellationToken cancellationToken = default)
    {
        var erro = ValidarNomeEDados(requisicao?.Nome, requisicao?.Dados ?? default);
        if (erro is not null) return erro;

        var agora = Agora();
        var projeto = Projeto.Criar(requisicao!.Nome!, requisicao.Dados.GetRawText(), agora, usuario.Exigir());
        AdicionarNovo(projeto, EnumSituacaoProjeto.Ativo, agora);
        return await GravarAsync(projeto, cancellationToken);
    }

    public async Task<Resultado<ProjetoDto>> CriarIdeiaAsync(CriarIdeiaRequest? requisicao, AutorDaGravacao autor, CancellationToken cancellationToken = default)
    {
        if (ValidarNome(requisicao?.Nome) is { } erro) return erro;

        var agora = Agora();
        var projeto = Projeto.Criar(requisicao!.Nome!, Projeto.DadosSemMontagem, agora, usuario.Exigir());
        AdicionarNovo(projeto, EnumSituacaoProjeto.Ideia, agora);
        if (autor.Origem.Tipo == EnumOrigemRegistro.Mcp)
            cadernos.AdicionarRegistro(RegistroDoCaderno.Anotacao(projeto.Id, "Ideia criada pelo Claude.", autor.Origem, agora));
        return await GravarAsync(projeto, cancellationToken);
    }

    // Todo projeto nasce com o instantâneo da versão 1 e o caderno, na mesma transação.
    private void AdicionarNovo(Projeto projeto, EnumSituacaoProjeto situacao, DateTime agora)
    {
        projetos.Adicionar(projeto);
        versoes.Adicionar(versionamento.GerarInstantaneo(projeto, agora));
        cadernos.Adicionar(Caderno.Criar(projeto.Id, situacao));
    }

    public async Task<Resultado<ProjetoDto>> AbrirAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var projeto = await projetos.ObterAsync(id, cancellationToken);
        return projeto is null ? NaoEncontrado<ProjetoDto>() : Resultado<ProjetoDto>.Ok(Mapear(projeto));
    }

    public async Task<Resultado<bool>> ExcluirAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var projeto = await projetos.ObterAsync(id, cancellationToken);
        if (projeto is null) return NaoEncontrado<bool>();
        projetos.Remover(projeto);
        await unidadeDeTrabalho.SalvarAsync(cancellationToken);
        return Resultado<bool>.Ok(true);
    }

    public async Task<Resultado<ProjetoDto>> SalvarAsync(Guid id, SalvarProjetoRequest? requisicao, CancellationToken cancellationToken = default)
    {
        var erro = ValidarNomeEDados(requisicao?.Nome, requisicao?.Dados ?? default);
        if (erro is not null) return erro;
        if (requisicao!.Versao is not { } versaoEsperada)
            return Resultado<ProjetoDto>.Falha(CodigosDeErro.Validacao, "A versão do projeto é obrigatória.");

        var projeto = await projetos.ObterAsync(id, cancellationToken);
        if (projeto is null) return NaoEncontrado<ProjetoDto>();

        return await ExecutarAsync(projeto, agora => projeto.Salvar(requisicao.Nome!, requisicao.Dados.GetRawText(), versaoEsperada, agora), cancellationToken);
    }

    public async Task<Resultado<ProjetoDto>> ImportarAsync(ImportarProjetoRequest? requisicao, CancellationToken cancellationToken = default)
    {
        if (requisicao is null || requisicao.Dados.ValueKind == JsonValueKind.Undefined)
            return Resultado<ProjetoDto>.Falha(CodigosDeErro.Validacao, "Os dados do projeto são obrigatórios.");
        if (requisicao.Nome is { } nome && nome.Trim().Length > Projeto.TamanhoMaximoDoNome)
            return Resultado<ProjetoDto>.Falha(CodigosDeErro.Validacao, $"O nome do projeto deve ter até {Projeto.TamanhoMaximoDoNome} caracteres.");

        try
        {
            var agora = Agora();
            var projeto = importacao.Importar(requisicao.Nome, requisicao.Dados.GetRawText(), agora, usuario.Exigir());
            AdicionarNovo(projeto, EnumSituacaoProjeto.Ativo, agora);
            await ImportarPrecosDoQuotesAsync(requisicao.Dados, cancellationToken);
            return await GravarAsync(projeto, cancellationToken);
        }
        catch (DominioException ex)
        {
            return TradutorDeErros.Traduzir<ProjetoDto>(ex);
        }
    }

    // Os preços do quotes entram no catálogo global na mesma transação do projeto. Quotes ausente ou malformado é ignorado.
    private async Task ImportarPrecosDoQuotesAsync(JsonElement dados, CancellationToken cancellationToken)
    {
        if (!dados.TryGetProperty("quotes", out var quotes) || quotes.ValueKind != JsonValueKind.Object) return;
        quotes.TryGetProperty("stores", out var stores);
        quotes.TryGetProperty("prices", out var prices);
        if (CotacaoAdapter.ConverterCotacao(stores, prices) is not { } cotacao) return;
        await servicoPrecos.ImportarCotacaoAsync(cotacao, cancellationToken);
    }

    public async Task<Resultado<IReadOnlyList<VersaoResumoDto>>> ListarVersoesAsync(Guid id, CancellationToken cancellationToken = default)
    {
        if (await projetos.ObterAsync(id, cancellationToken) is null)
            return NaoEncontrado<IReadOnlyList<VersaoResumoDto>>();

        var lista = await versoes.ListarPorProjetoAsync(id, cancellationToken);
        IReadOnlyList<VersaoResumoDto> dtos = lista.Select(v => new VersaoResumoDto(v.Id, v.Versao, v.CriadoEm)).ToList();
        return Resultado<IReadOnlyList<VersaoResumoDto>>.Ok(dtos);
    }

    public async Task<Resultado<ProjetoDto>> RestaurarAsync(Guid id, Guid versaoId, RestaurarVersaoRequest? requisicao, CancellationToken cancellationToken = default)
    {
        if (requisicao?.Versao is not { } versaoEsperada)
            return Resultado<ProjetoDto>.Falha(CodigosDeErro.Validacao, "A versão atual do projeto é obrigatória.");

        var projeto = await projetos.ObterAsync(id, cancellationToken);
        if (projeto is null) return NaoEncontrado<ProjetoDto>();
        var alvo = await versoes.ObterAsync(id, versaoId, cancellationToken);
        if (alvo is null) return Resultado<ProjetoDto>.Falha(CodigosDeErro.NaoEncontrado, "Versão não encontrada.");

        return await ExecutarAsync(projeto, agora => projeto.Restaurar(alvo, versaoEsperada, agora), cancellationToken);
    }

    // Aplica a mudança no domínio, grava o instantâneo da nova versão e persiste tudo junto.
    private async Task<Resultado<ProjetoDto>> ExecutarAsync(Projeto projeto, Action<DateTime> mudanca, CancellationToken cancellationToken)
    {
        try
        {
            var agora = Agora();
            mudanca(agora);
            versoes.Adicionar(versionamento.GerarInstantaneo(projeto, agora));
            return await GravarAsync(projeto, cancellationToken);
        }
        catch (DominioException ex)
        {
            return TradutorDeErros.Traduzir<ProjetoDto>(ex);
        }
    }

    private async Task<Resultado<ProjetoDto>> GravarAsync(Projeto projeto, CancellationToken cancellationToken)
    {
        try
        {
            await unidadeDeTrabalho.SalvarAsync(cancellationToken);
            return Resultado<ProjetoDto>.Ok(Mapear(projeto));
        }
        catch (DominioException ex)
        {
            return TradutorDeErros.Traduzir<ProjetoDto>(ex);
        }
    }

    private static Resultado<ProjetoDto>? ValidarNome(string? nome)
    {
        if (string.IsNullOrWhiteSpace(nome))
            return Resultado<ProjetoDto>.Falha(CodigosDeErro.Validacao, "O nome do projeto é obrigatório.");
        if (nome.Trim().Length > Projeto.TamanhoMaximoDoNome)
            return Resultado<ProjetoDto>.Falha(CodigosDeErro.Validacao, $"O nome do projeto deve ter até {Projeto.TamanhoMaximoDoNome} caracteres.");
        return null;
    }

    private static Resultado<ProjetoDto>? ValidarNomeEDados(string? nome, JsonElement dados)
    {
        if (ValidarNome(nome) is { } erro) return erro;
        if (dados.ValueKind != JsonValueKind.Object)
            return Resultado<ProjetoDto>.Falha(CodigosDeErro.Validacao, "Os dados do projeto devem ser um objeto JSON.");
        return null;
    }

    private static Resultado<T> NaoEncontrado<T>() => Resultado<T>.Falha(CodigosDeErro.NaoEncontrado, "Projeto não encontrado.");

    private DateTime Agora() => relogio.GetUtcNow().UtcDateTime;

    private static ProjetoDto Mapear(Projeto p) =>
        new(p.Id, p.Nome, p.Versao, JsonSerializer.Deserialize<JsonElement>(p.Dados), p.CriadoEm, p.AtualizadoEm);
}
