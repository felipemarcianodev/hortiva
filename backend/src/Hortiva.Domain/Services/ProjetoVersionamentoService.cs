using Hortiva.Domain.Entities;

namespace Hortiva.Domain.Services;

/// <summary>Gera o instantâneo do projeto a cada salvamento (POST, PUT, importação e restauração).</summary>
public class ProjetoVersionamentoService
{
    /// <summary>Instantâneo do estado atual do projeto, com o número da versão resultante.</summary>
    public ProjetoVersao GerarInstantaneo(Projeto projeto, DateTime agoraUtc) =>
        ProjetoVersao.Criar(projeto.Id, projeto.Versao, projeto.Dados, agoraUtc);
}
