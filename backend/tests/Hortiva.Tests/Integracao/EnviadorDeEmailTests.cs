using System.Net;
using System.Net.Sockets;
using System.Text;
using Hortiva.Domain.Exceptions;
using Hortiva.Domain.Interfaces;
using Hortiva.Infra.Data.Servicos;

namespace Hortiva.Tests.Integracao;

/// <summary>O envio real contra um servidor SMTP mínimo, na própria máquina.</summary>
public class EnviadorDeEmailTests
{
    private static async Task<string> AtenderAsync(TcpListener ouvinte, string respostaAoDestinatario = "250 ok")
    {
        using var cliente = await ouvinte.AcceptTcpClientAsync();
        using var leitor = new StreamReader(cliente.GetStream(), Encoding.UTF8);
        await using var saida = new StreamWriter(cliente.GetStream(), new UTF8Encoding(false)) { NewLine = "\r\n", AutoFlush = true };
        var recebido = new StringBuilder();
        await saida.WriteLineAsync("220 teste");
        while (await leitor.ReadLineAsync() is { } linha)
        {
            recebido.AppendLine(linha);
            if (linha.StartsWith("DATA"))
            {
                await saida.WriteLineAsync("354 manda");
                while (await leitor.ReadLineAsync() is { } parte && parte != ".") recebido.AppendLine(parte);
                await saida.WriteLineAsync("250 aceito");
            }
            else if (linha.StartsWith("QUIT")) { await saida.WriteLineAsync("221 tchau"); break; }
            else await saida.WriteLineAsync(linha.StartsWith("RCPT") ? respostaAoDestinatario : "250 ok");
        }
        return recebido.ToString();
    }

    private static (TcpListener Ouvinte, ContaDeEmail Conta) Servidor(bool segura = false)
    {
        var ouvinte = new TcpListener(IPAddress.Loopback, 0);
        ouvinte.Start();
        return (ouvinte, new ContaDeEmail("127.0.0.1", ((IPEndPoint)ouvinte.LocalEndpoint).Port, segura, null, null, "de@exemplo.com.br", "Hortiva", "para@exemplo.com.br"));
    }

    private static readonly MensagemDeEmail Mensagem = new("Hortiva: medir", "Medir", "<p>Medir</p>");

    [Fact]
    public async Task Enviar_ServidorAceita_EntregaAoDestinatario()
    {
        var (ouvinte, conta) = Servidor();
        var atendimento = AtenderAsync(ouvinte);

        await new EnviadorDeEmail().EnviarAsync(conta, Mensagem);

        var recebido = await atendimento;
        Assert.Contains("RCPT TO:<para@exemplo.com.br>", recebido);
        Assert.Contains("Subject: Hortiva: medir", recebido);
        ouvinte.Stop();
    }

    [Fact]
    public async Task Enviar_DestinatarioRecusadoOuSemTls_ExplicaOMotivo()
    {
        var (ouvinte, conta) = Servidor();
        var atendimento = AtenderAsync(ouvinte, "550 nao existe");
        Assert.Contains("quem recebe", (await Assert.ThrowsAsync<FalhaNoEnvioException>(() => new EnviadorDeEmail().EnviarAsync(conta, Mensagem))).Message);
        ouvinte.Stop();

        var (semTls, segura) = Servidor(segura: true);
        atendimento = AtenderAsync(semTls);
        Assert.Contains("conexão segura", (await Assert.ThrowsAsync<FalhaNoEnvioException>(() => new EnviadorDeEmail().EnviarAsync(segura, Mensagem))).Message);
        semTls.Stop();
    }

    [Fact]
    public async Task Enviar_ServidorForaDoAr_ExplicaOMotivo()
    {
        var (ouvinte, conta) = Servidor();
        ouvinte.Stop();

        Assert.Contains("conectar", (await Assert.ThrowsAsync<FalhaNoEnvioException>(() => new EnviadorDeEmail().EnviarAsync(conta, Mensagem))).Message);
    }
}
