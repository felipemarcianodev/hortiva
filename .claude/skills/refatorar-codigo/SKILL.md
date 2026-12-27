---
name: refatorar-codigo
description: Roteiro para trazer código que já existe para o padrão do dono (métodos de até 50 linhas, nome no infinitivo e sem preposição, record, aplicação que orquestra, serviço de domínio, domínio rico, FluentValidation, adapter e Strategy) sem mudar o comportamento. Use quando o usuário pedir para refatorar, melhorar ou reescrever código, pagar dívida técnica ou dividir um método grande.
---

# Refatorar para o padrão de código

A norma está em `docs/padrao-de-codigo.md`. Refatorar é mudar a forma e **manter o comportamento**: mesma rota, mesmo JSON, mesma mensagem de erro, mesma ordem de validação, mesma gravação.

## Antes

1. Liste o que está fora: `node .claude/hooks/padrao-codigo.mjs listar <parte do caminho>`.
2. Escolha **uma área pequena**, que builda e é testada sozinha. Mais de uma área pede plano faseado.
3. Rode os testes da área. Comportamento sem teste ganha um **antes** da mudança, e ele precisa passar no código antigo.

## A mudança, nesta ordem

1. **Validador** com as regras de forma, na mesma ordem e com as mesmas mensagens.
2. **Entidade** recebe a regra que estava fora dela.
3. **Serviço de domínio** com a ação, quando houver regra, mais de uma entidade ou repositório. Confere os argumentos na entrada.
4. **Adapter** com as conversões.
5. **`AppService`** fica só com a orquestração.
6. **Nomes** no infinitivo e sem preposição, inclusive nas interfaces e em quem chama.
7. Apague o que sobrou. Nenhum método antigo fica "por garantia".

## Cuidados

- **Não crie camada vazia.** Serviço que só repassa a chamada não ajuda ninguém.
- **Strategy só para comportamento** que varia de verdade.
- **Nome que sai para fora não muda:** rota, campo do JSON, coluna, evento, ferramenta de MCP e mensagem.
- **Transação:** o que era gravado junto continua junto. Confira as leituras feitas depois da gravação.
- **Banco:** item novo dentro de uma coleção da entidade só vira inserção se a chave não for gerada pelo banco. Confira o mapeamento.
- **Concorrência:** a trava de versão continua valendo.

## Depois

1. Build e testes verdes. Falhou: corrija o código, não o teste. Teste só muda quando cita um nome que mudou.
2. Passe o agente `revisor-de-codigo` no diff.
3. Registre a dívida menor, se o repositório a controla: `node .claude/hooks/padrao-codigo.mjs divida`.
4. Conte ao dono o que mudou de forma e o que garante que o comportamento é o mesmo.
