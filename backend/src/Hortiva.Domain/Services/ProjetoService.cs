using Hortiva.Domain.Entities;
using Hortiva.Domain.Enums;
using Hortiva.Domain.Exceptions;
using Hortiva.Domain.Interfaces;

namespace Hortiva.Domain.Services;

/// <summary>
/// Ações sobre o projeto. Toda versão nova sai com o instantâneo dela, e todo projeto nasce com o caderno. As mudanças ficam
/// pendentes: quem chama grava tudo na mesma transação.
/// </summary>
public class ProjetoService(
    IProjetoRepositorio projetos,
    IProjetoVersaoRepositorio versoes,
    ICadernoRepositorio cadernos,
    ProjetoVersionamentoService versionamento,
    ProjetoImportacaoService importacao,
    IUsuarioAtual usuario,
    TimeProvider relogio)
{
    public async Task<Projeto> ObterProjetoAsync(Guid id, CancellationToken cancellationToken = default) =>
        await projetos.ObterAsync(id, cancellationToken) ?? throw new RecursoNaoEncontradoException("Projeto não encontrado.");

    public Projeto CriarProjeto(string nome, string dados)
    {
        var agora = relogio.ObterAgora();
        return IncluirProjeto(Projeto.Criar(nome, dados, agora, usuario.Exigir()), EnumSituacaoProjeto.Ativo, agora);
    }

    /// <summary>Ideia é um projeto sem montagem. A que vem de um agente já nasce com a anotação de quem criou.</summary>
    public Projeto CriarIdeia(string nome, OrigemDoRegistro origem)
    {
        ArgumentNullException.ThrowIfNull(origem);
        var agora = relogio.ObterAgora();
        var projeto = IncluirProjeto(Projeto.Criar(nome, Projeto.DadosSemMontagem, agora, usuario.Exigir()), EnumSituacaoProjeto.Ideia, agora);
        if (origem.Tipo == EnumOrigemRegistro.Mcp)
            cadernos.AdicionarRegistro(RegistroDoCaderno.CriarAnotacao(projeto.Id, "Ideia criada pelo Claude.", origem, agora));
        return projeto;
    }

    public Projeto ImportarProjeto(string? nome, string dados)
    {
        var agora = relogio.ObterAgora();
        return IncluirProjeto(importacao.Importar(nome, dados, agora, usuario.Exigir()), EnumSituacaoProjeto.Ativo, agora);
    }

    public async Task<Projeto> SalvarProjetoAsync(Guid id, string nome, string dados, int versaoEsperada, CancellationToken cancellationToken = default)
    {
        var projeto = await ObterProjetoAsync(id, cancellationToken);
        var agora = relogio.ObterAgora();
        projeto.Salvar(nome, dados, versaoEsperada, agora);
        versoes.Adicionar(versionamento.GerarInstantaneo(projeto, agora));
        return projeto;
    }

    public async Task<Projeto> RestaurarVersaoAsync(Guid id, Guid versaoId, int versaoEsperada, CancellationToken cancellationToken = default)
    {
        var projeto = await ObterProjetoAsync(id, cancellationToken);
        var alvo = await versoes.ObterAsync(id, versaoId, cancellationToken) ?? throw new RecursoNaoEncontradoException("Versão não encontrada.");
        var agora = relogio.ObterAgora();
        projeto.Restaurar(alvo, versaoEsperada, agora);
        versoes.Adicionar(versionamento.GerarInstantaneo(projeto, agora));
        return projeto;
    }

    public async Task ExcluirProjetoAsync(Guid id, CancellationToken cancellationToken = default) =>
        projetos.Remover(await ObterProjetoAsync(id, cancellationToken));

    private Projeto IncluirProjeto(Projeto projeto, EnumSituacaoProjeto situacao, DateTime agora)
    {
        projetos.Adicionar(projeto);
        versoes.Adicionar(versionamento.GerarInstantaneo(projeto, agora));
        cadernos.Adicionar(Caderno.Criar(projeto.Id, situacao));
        return projeto;
    }
}
