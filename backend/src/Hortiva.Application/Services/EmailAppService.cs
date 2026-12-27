using FluentValidation;
using Hortiva.Application.Adapters;
using Hortiva.Application.Common;
using Hortiva.Application.Dtos;
using Hortiva.Application.Validators;
using Hortiva.Domain.Entities;
using Hortiva.Domain.Exceptions;
using Hortiva.Domain.Interfaces;
using Hortiva.Domain.Services;

namespace Hortiva.Application.Services;

public class EmailAppService(
    ILembreteRepositorio repositorio, EmailService servicoEmail, IEnviadorDeEmail enviador, IUnidadeDeTrabalho unidadeDeTrabalho,
    IValidator<SalvarEmailRequest> validador) : IEmailAppService
{
    public Task<Resultado<ConfiguracaoDeEmailDto>> ObterAsync(CancellationToken cancellationToken = default) =>
        CasoUso.ExecutarAsync(async () => Converter(await repositorio.ObterEmailAsync(cancellationToken)));

    public Task<Resultado<ConfiguracaoDeEmailDto>> SalvarAsync(SalvarEmailRequest? requisicao, CancellationToken cancellationToken = default) =>
        CasoUso.ExecutarAsync(async () =>
        {
            var dados = validador.Exigir(requisicao, "Informe os dados do e-mail.");
            var configuracao = await servicoEmail.ConfigurarEmailAsync(EmailAdapter.ConverterRequisicao(dados), cancellationToken);
            await unidadeDeTrabalho.SalvarAsync(cancellationToken);
            return Converter(configuracao);
        });

    public Task<Resultado<ConfiguracaoDeEmailDto>> ApagarAsync(CancellationToken cancellationToken = default) =>
        CasoUso.ExecutarAsync(async () =>
        {
            if (await servicoEmail.RemoverEmailAsync(cancellationToken)) await unidadeDeTrabalho.SalvarAsync(cancellationToken);
            return Converter(null);
        });

    public Task<Resultado<EmailDeTesteDto>> TestarAsync(CancellationToken cancellationToken = default) =>
        CasoUso.ExecutarAsync(async () =>
        {
            var salva = await repositorio.ObterEmailAsync(cancellationToken)
                ?? throw new OperacaoRecusadaException("Salve a configuração antes de enviar o teste.");
            await enviador.EnviarAsync(servicoEmail.AbrirConta(salva), MensagensDeEmail.MontarTeste(), cancellationToken);
            return new EmailDeTesteDto(salva.Destinatario);
        });

    private ConfiguracaoDeEmailDto Converter(ConfiguracaoDeEmail? c) => EmailAdapter.ConverterConfiguracao(c, servicoEmail.VerificarSenha(c));
}
