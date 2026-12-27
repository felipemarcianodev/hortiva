# Padrão de código

Regras do dono para todo código C# e TypeScript, escrito por pessoa ou por IA. O resumo bloqueante está no `CLAUDE.md`; aqui estão a explicação e os exemplos.

## As regras

| Regra | Como aplicar | Quem confere |
|---|---|---|
| Nome de método é ação | Verbo no infinitivo, sem preposição: `ObterItem`, `CalcularPeso`. Não `ItemPorId`, `Agora` nem `DoLembrete` | hook e CI |
| Método curto | No máximo 50 linhas, da assinatura à chave final. Passou disso, divida em passos com nome | hook e CI |
| `record` para o que é só leitura | DTO, requisição, comando e objeto de valor. Entidade continua `class`: tem identidade e muda de estado | hook e CI |
| Aplicação orquestra | O `AppService` valida, chama o serviço de domínio, grava e converte a resposta. Não decide regra | revisor |
| Serviço de domínio tem uma ação | Um método público para cada ação do negócio, com nome que diz qual é | revisor |
| Domínio rico | A entidade protege as próprias regras. Ninguém altera propriedade de fora nem confere por ela | revisor |
| Programação defensiva | O serviço de domínio confere os argumentos e o estado na entrada e falha com mensagem clara | revisor |
| FluentValidation antes de persistir | Toda entrada que grava tem um validador, chamado antes do domínio | revisor e, onde houver, teste de arquitetura |
| Conversão tem lugar próprio | Entidade em DTO, e o contrário, por adapter ou factory. Nunca espalhada no `AppService` | revisor |
| Pattern quando ajuda a ler | Vários comportamentos num `switch` viram Strategy. Escolha de valor continua `switch` | revisor |
| SOLID, DRY, KISS e YAGNI | Uma razão para mudar por classe; regra escrita uma vez; a solução mais simples; nada para um futuro que ninguém pediu | revisor |

## Onde cada coisa fica no backend

```
Controller  →  AppService  →  Validador (FluentValidation)
                    │
                    ├──────→  Serviço de domínio  →  Entidade
                    │                 └───────────→  Repositório (interface)
                    ├──────→  Unidade de trabalho (grava)
                    └──────→  Adapter (monta o DTO)
```

O validador confere a **forma** da entrada: obrigatório, tamanho, formato. A entidade confere a **regra** e continua se protegendo, mesmo que o validador já tenha conferido o mesmo limite. O limite é uma constante só, na entidade, usada pelos dois.

## Exemplo

Um método de 59 linhas, que validava, convertia, decidia e gravava, virou isto:

```csharp
// Aplicação: só orquestra.
public Task<Resultado<PrecoDoItemDto>> DefinirPrecoAsync(DefinirPrecoRequest? requisicao, CancellationToken cancellationToken = default) =>
    CasoUso.ExecutarAsync(async () =>
    {
        validador.Exigir(requisicao);
        var item = await precos.DefinirPrecoAsync(PrecoAdapter.ConverterRequisicao(requisicao!), cancellationToken);
        await unidadeDeTrabalho.SalvarAsync(cancellationToken);
        return PrecoAdapter.ConverterItem(requisicao!.Chave!, item, await lojas.ListarAsync(cancellationToken));
    });

// Entidade: ela mesma garante um preço por loja.
public void DefinirPreco(Guid lojaId, decimal valor, DateTime agoraUtc)
{
    if (lojaId == Guid.Empty) throw new ArgumentException("A loja é obrigatória.", nameof(lojaId));
    var preco = _precos.Find(p => p.LojaId == lojaId);
    if (preco is null) _precos.Add(Preco.Criar(Id, lojaId, valor, agoraUtc));
    else preco.Atualizar(valor, agoraUtc);
}
```

## Quando a regra não se aplica

- **Nome imposto de fora:** ciclo de vida do Angular, `override`, `Main`, extensão `Add…` e `Use…` do .NET. O verificador já conhece esses casos. Verbo em inglês no imperativo vale como infinitivo.
- **Nome de teste:** `Metodo_Cenario_ResultadoEsperado`.
- **`switch` que só escolhe um valor**, com poucos casos estáveis: um Strategy ali só espalharia o código, contra KISS e YAGNI.
- **`record` com segredo:** o `ToString` automático mostra tudo. Sobrescreva-o, para senha e chave não irem parar num log.
- **Serviço de domínio que só repassaria a chamada:** consulta simples, sem regra, vai do `AppService` direto ao repositório.

Outra exceção entra em `.claude/hooks/padrao-codigo.excecoes.txt`, com o motivo.

## Código que já existia

- **Refatoração** muda a forma sem mudar o comportamento. Teste antes, mudança pequena, teste depois.
- **Regra do escoteiro:** quem mexe num método antigo o deixa dentro do padrão, se couber na mudança.
- **Dívida técnica** é o que ainda está fora. Os totais ficam em `.claude/hooks/padrao-codigo.limites.json`, quando registrados, e só podem diminuir.

O roteiro está na skill `refatorar-codigo`.

## Comandos

```bash
node .claude/hooks/padrao-codigo.mjs listar            # o que está fora do padrão
node .claude/hooks/padrao-codigo.mjs listar Services   # só nos caminhos que contêm "Services"
node .claude/hooks/padrao-codigo.mjs conferir          # compara com a dívida registrada
node .claude/hooks/padrao-codigo.mjs divida            # registra a dívida menor
```

O verificador lê o texto, sem compilar. Ele pode deixar passar um caso raro; por isso o revisor lê a mudança antes do commit.
