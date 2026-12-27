using Hortiva.Domain.Enums;
using Hortiva.Domain.Exceptions;

namespace Hortiva.Domain.Entities;

/// <summary>
/// Lembrete por e-mail de um projeto ou do próximo passo dele. O envio reserva o lembrete antes de mandar: se a API cair no meio,
/// ele vira falha em vez de sair duas vezes.
/// </summary>
public class Lembrete
{
    public const int TamanhoMaximo = 300;
    public const int MaximoAgendadosPorProjeto = 50;
    public const int MaximoDeTentativas = 5;

    /// <summary>Depois desse tempo, um envio que não terminou é dado como interrompido.</summary>
    public static readonly TimeSpan PrazoDoEnvio = TimeSpan.FromMinutes(5);

    private static readonly int[] EsperaEmMinutos = [5, 15, 60, 240];

    public Guid Id { get; private set; }
    public Guid ProjetoId { get; private set; }
    public string Texto { get; private set; } = string.Empty;

    /// <summary>É do próximo passo: mudar ou concluir o passo cancela o lembrete.</summary>
    public bool DoPasso { get; private set; }

    /// <summary>Data e hora marcadas (UTC). Não mudam quando o envio atrasa.</summary>
    public DateTime Quando { get; private set; }

    public EnumEstadoDoLembrete Estado { get; private set; }
    public int Tentativas { get; private set; }
    public DateTime ProximaTentativaEm { get; private set; }
    public DateTime? ReservadoEm { get; private set; }
    public DateTime? EnviadoEm { get; private set; }
    public string? Erro { get; private set; }
    public DateTime CriadoEm { get; private set; }

    private Lembrete() { }

    public static Lembrete Criar(Guid projetoId, string? texto, bool doPasso, DateTime quandoUtc, DateTime agoraUtc)
    {
        var limpo = TextoDoCaderno.LimparObrigatorio(texto, TamanhoMaximo, "Lembrete");
        if (quandoUtc <= agoraUtc) throw new EntradaInvalidaException("A data e a hora do lembrete precisam ser no futuro.");
        if (quandoUtc > agoraUtc.AddYears(5)) throw new EntradaInvalidaException("O lembrete pode ser marcado para até 5 anos à frente.");
        return new Lembrete
        {
            Id = Guid.NewGuid(),
            ProjetoId = projetoId,
            Texto = limpo,
            DoPasso = doPasso,
            Quando = quandoUtc,
            ProximaTentativaEm = quandoUtc,
            Estado = EnumEstadoDoLembrete.Agendado,
            CriadoEm = agoraUtc,
        };
    }

    public void Cancelar()
    {
        if (Estado == EnumEstadoDoLembrete.Cancelado) return;
        if (Estado is not (EnumEstadoDoLembrete.Agendado or EnumEstadoDoLembrete.Falhou))
            throw new OperacaoRecusadaException("Este lembrete já saiu ou está saindo agora.");
        Estado = EnumEstadoDoLembrete.Cancelado;
    }

    public void TentarDeNovo(DateTime agoraUtc)
    {
        if (Estado != EnumEstadoDoLembrete.Falhou) throw new OperacaoRecusadaException("Só um lembrete que falhou pode ser enviado de novo.");
        Estado = EnumEstadoDoLembrete.Agendado;
        Tentativas = 0;
        ProximaTentativaEm = agoraUtc;
    }

    public void Reservar(DateTime agoraUtc)
    {
        if (Estado != EnumEstadoDoLembrete.Agendado) throw new OperacaoRecusadaException("O lembrete não está agendado.");
        Estado = EnumEstadoDoLembrete.Enviando;
        ReservadoEm = agoraUtc;
        Tentativas++;
    }

    public void MarcarEnviado(DateTime agoraUtc)
    {
        Estado = EnumEstadoDoLembrete.Enviado;
        EnviadoEm = agoraUtc;
        ReservadoEm = null;
        Erro = null;
    }

    /// <summary>Volta para a fila com espera crescente; na última tentativa, vira falha.</summary>
    public void MarcarFalha(string motivo, DateTime agoraUtc)
    {
        Erro = motivo;
        ReservadoEm = null;
        if (Tentativas >= MaximoDeTentativas) { Estado = EnumEstadoDoLembrete.Falhou; return; }
        Estado = EnumEstadoDoLembrete.Agendado;
        ProximaTentativaEm = agoraUtc.AddMinutes(EsperaEmMinutos[Math.Min(Tentativas, EsperaEmMinutos.Length) - 1]);
    }

    /// <summary>A API parou no meio do envio: não dá para saber se o e-mail saiu, então ele não é repetido sozinho.</summary>
    public void MarcarInterrompido()
    {
        Estado = EnumEstadoDoLembrete.Falhou;
        ReservadoEm = null;
        Erro = "O envio foi interrompido e o e-mail pode ter saído. Confira a caixa de entrada antes de tentar de novo.";
    }
}
