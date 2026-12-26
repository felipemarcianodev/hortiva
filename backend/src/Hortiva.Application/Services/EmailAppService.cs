using Hortiva.Application.Common;
using Hortiva.Application.Dtos;
using Hortiva.Domain.Entities;
using Hortiva.Domain.Exceptions;
using Hortiva.Domain.Interfaces;

namespace Hortiva.Application.Services;

public class EmailAppService(
    ILembreteRepositorio repositorio, ICofreDeSegredos cofre, IEnviadorDeEmail enviador, IUnidadeDeTrabalho unidadeDeTrabalho, TimeProvider relogio) : IEmailAppService
{
    public async Task<Resultado<ConfiguracaoDeEmailDto>> ObterAsync(CancellationToken cancellationToken = default) =>
        Resultado<ConfiguracaoDeEmailDto>.Ok(Mapear(await repositorio.ObterEmailAsync(cancellationToken)));

    public async Task<Resultado<ConfiguracaoDeEmailDto>> SalvarAsync(SalvarEmailRequest? requisicao, CancellationToken cancellationToken = default)
    {
        try
        {
            if (requisicao is null) throw new EntradaInvalidaException("Informe os dados do e-mail.");
            if (requisicao.Senha is { Length: > ConfiguracaoDeEmail.TamanhoMaximoDaSenha })
                throw new EntradaInvalidaException($"Senha: use até {ConfiguracaoDeEmail.TamanhoMaximoDaSenha} caracteres.");

            var salva = await repositorio.ObterEmailAsync(cancellationToken);
            var configuracao = salva ?? new ConfiguracaoDeEmail();
            configuracao.Configurar(
                requisicao.Servidor, requisicao.Porta, requisicao.ConexaoSegura, requisicao.Usuario,
                string.IsNullOrEmpty(requisicao.Senha) ? null : cofre.Cifrar(requisicao.Senha),
                requisicao.Remetente, requisicao.NomeDoRemetente, requisicao.Destinatario, relogio.GetUtcNow().UtcDateTime);
            if (salva is null) repositorio.AdicionarEmail(configuracao);
            await unidadeDeTrabalho.SalvarAsync(cancellationToken);
            return Resultado<ConfiguracaoDeEmailDto>.Ok(Mapear(configuracao));
        }
        catch (DominioException ex)
        {
            return TradutorDeErros.Traduzir<ConfiguracaoDeEmailDto>(ex);
        }
    }

    public async Task<Resultado<ConfiguracaoDeEmailDto>> ApagarAsync(CancellationToken cancellationToken = default)
    {
        if (await repositorio.ObterEmailAsync(cancellationToken) is { } salva)
        {
            repositorio.RemoverEmail(salva);
            await unidadeDeTrabalho.SalvarAsync(cancellationToken);
        }
        return Resultado<ConfiguracaoDeEmailDto>.Ok(Mapear(null));
    }

    public async Task<Resultado<EmailDeTesteDto>> TestarAsync(CancellationToken cancellationToken = default)
    {
        if (await repositorio.ObterEmailAsync(cancellationToken) is not { } salva)
            return Resultado<EmailDeTesteDto>.Falha(CodigosDeErro.OperacaoRecusada, "Salve a configuração antes de enviar o teste.");
        try
        {
            await enviador.EnviarAsync(ContaDoEmail.Abrir(salva, cofre), MensagensDeEmail.Teste(), cancellationToken);
            return Resultado<EmailDeTesteDto>.Ok(new EmailDeTesteDto(salva.Destinatario));
        }
        catch (FalhaNoEnvioException ex)
        {
            return Resultado<EmailDeTesteDto>.Falha(CodigosDeErro.OperacaoRecusada, ex.Message);
        }
    }

    // A senha nunca volta: a tela só sabe se ela existe e se ainda pode ser lida.
    private ConfiguracaoDeEmailDto Mapear(ConfiguracaoDeEmail? c) => c is null
        ? new ConfiguracaoDeEmailDto(false, null, null, true, null, false, null, null, null, null)
        : new ConfiguracaoDeEmailDto(true, c.Servidor, c.Porta, c.ConexaoSegura, c.Usuario, cofre.Decifrar(c.SenhaCifrada) is not null,
            c.Remetente, c.NomeDoRemetente, c.Destinatario, c.AtualizadoEm);
}
