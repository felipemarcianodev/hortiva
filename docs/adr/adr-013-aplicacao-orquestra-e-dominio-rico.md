# ADR-013: A aplicação orquestra e o domínio decide

**Data:** 2026-12-27
**Status:** Aceita
**Contexto:** Papel de cada camada do backend; detalha a ADR-002, sem mudar as camadas

---

## Contexto

As camadas da ADR-002 estavam certas, mas o conteúdo delas não: serviços de aplicação validavam a entrada, decidiam regra, convertiam e gravavam no mesmo método. O maior tinha 59 linhas. O dono tem um padrão de código e quer que ele valha em todos os projetos.

## Decisão

- O `AppService` valida, chama o serviço de domínio, grava e converte a resposta.
- A regra fica na entidade ou num serviço de domínio com uma ação bem definida, que confere os argumentos na entrada.
- O FluentValidation confere a forma de toda requisição que grava, antes do domínio. Os validadores ficam em `Hortiva.Application/Validators`.
- A conversão entre entidade e DTO fica em `Hortiva.Application/Adapters`.
- O que dá para medir (tamanho, nome e `record`) é cobrado por hook e pela CI; o resto, pelo agente `revisor-de-codigo`.

A norma completa está em `docs/padrao-de-codigo.md`.

## Consequências

- Mais arquivos, cada um menor e com um assunto só.
- O limite de tamanho e de formato aparece no validador e na entidade, sempre pela mesma constante.
- Continua sem Clean Architecture, sem CQRS e com um contexto só.
- O que já existia é corrigido por fases, em `docs/PLANO-PADRAO-DE-CODIGO.md`. O que falta é dívida registrada, que só pode diminuir.
