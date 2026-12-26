# Servidor MCP do Hortiva

O Claude registra ideias, anotações, decisões, links, situação e próximo passo no caderno dos projetos durante a conversa. A decisão está na ADR-008.

## Ligar o Claude Code

1. Com o Hortiva no ar, abra **Configurações > Acesso de agentes**.
2. Dê um nome ao token, marque **Pode registrar no caderno** e crie. Sem marcar, o token só lê.
3. Copie o comando que aparece e cole no terminal. O token aparece **uma vez só**.
4. No Claude Code, use `/mcp` para conferir se o `hortiva` está conectado.

O token fica na configuração do Claude Code, na sua pasta de usuário. **Nunca o coloque num arquivo do repositório**, que é público.

Para trocar o token, rode `claude mcp remove --scope user hortiva`, crie outro e revogue o antigo na tela.

## O que o Claude pode fazer

| Ferramenta | O que faz | Exige registrar |
|---|---|---|
| `listar_projetos` | Lista os projetos, com filtro por situação e nome | não |
| `ler_caderno` | Lê a situação, o próximo passo e os registros que valem | não |
| `criar_ideia` | Cria um projeto só com o nome | sim |
| `acrescentar_registro` | Acrescenta anotação, decisão com motivo ou link | sim |
| `mudar_situacao` | Muda para ideia, ativo, parado ou concluído | sim |
| `definir_proximo_passo` | Define ou tira o próximo passo | sim |

Nenhuma ferramenta exclui, desfaz ou mexe na montagem, no catálogo ou nas configurações. O que o Claude grava aparece no caderno com a marca "pelo Claude" e pode ser desfeito na tela.

O token só alcança os projetos de quem o criou. Trocar a senha ou desativar o usuário no Keycloak **não** o cancela: nesses casos, revogue os tokens na tela.

## Limites

- 30 requisições por minuto, contadas por IP, e 500 chamadas de ferramenta por dia, contadas por token. O dia vira à meia-noite no horário UTC.
- Validade de 1 a 365 dias; o padrão é 90.
- Até 20 tokens ativos.
- A auditoria guarda por 180 dias a ferramenta, o projeto e o resultado, sem o texto gravado.

## Só neste computador

A API atende apenas neste computador, então o Claude Code daqui alcança o MCP, mas o chat do Claude e o celular não. Para eles, o Hortiva precisaria de endereço público com HTTPS (Fase 8 do plano).

## Detalhes técnicos

- Endereço: `http://localhost:5140/api/mcp`, configurável em `Mcp:Endereco`.
- Transporte Streamable HTTP, com uma mensagem JSON-RPC por `POST`. O `GET` responde 405.
- Métodos: `initialize`, `ping`, `tools/list` e `tools/call`.
- Pedido com o cabeçalho `Origin` só passa se a origem estiver em `Mcp:OrigensPermitidas`. A API inteira recusa `Host` fora de `AllowedHosts`.
